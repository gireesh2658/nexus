import { useEffect, useState, useCallback, useId } from 'react';
import { RefreshCw, AlertTriangle, Table } from 'lucide-react';
import { meetingService } from '../services/meetingService';
import { useAuthStore } from '../store/authStore';
import type { Meeting } from '../types';
import toast from 'react-hot-toast';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { EmptyState, ErrorBanner, Skeleton } from '../components/ui/States';
import { getAttentionBand, summarizeTimelineBuckets } from '../utils/telemetryBands';

interface TimelinePoint {
  bucket: string;
  avg_score: number;
  min_score: number;
  max_score: number;
  sample_count: number;
}

interface SegmentPoint {
  segment: string;
  avg_score: number;
}

interface ParticipantStat {
  participant_id: string;
  avg_score: number;
  avg_visual: number;
  avg_behavioral: number;
  avg_audio: number;
  total_events: number;
}

interface MeetingAnalyticsPayload {
  meeting_id: string;
  timeline: TimelinePoint[];
  low_engagement_segments: SegmentPoint[];
  participants?: ParticipantStat[];
}

const BAND_BAR_COLOR: Record<string, string> = {
  attentive: 'var(--status-success)',
  drifting: 'var(--status-warning)',
  away: 'var(--status-danger)',
  paused: 'var(--ink-muted)',
};

const Analytics = () => {
  const token = useAuthStore((state) => state.token);
  const selectId = useId();

  const [metrics, setMetrics] = useState({ total: 0, upcoming: 0, active: 0, history: 0 });
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [selectedMeetingId, setSelectedMeetingId] = useState<string>('');
  const [analyticsData, setAnalyticsData] = useState<MeetingAnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingChart, setLoadingChart] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showTableView, setShowTableView] = useState(false);

  const fetchAnalyticsForMeeting = useCallback(
    async (meetingId: string) => {
      if (!meetingId || !token) return;
      setLoadingChart(true);
      try {
        const baseUrl = import.meta.env.VITE_ANALYSIS_URL || '';
        const res = await fetch(`${baseUrl}/api/analytics/meeting/${meetingId}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const json = (await res.json()) as MeetingAnalyticsPayload;
          setAnalyticsData(json);
        } else {
          setAnalyticsData(null);
        }
      } catch {
        setAnalyticsData(null);
      } finally {
        setLoadingChart(false);
      }
    },
    [token]
  );

  const fetchMetrics = useCallback(
    async (isManual = false) => {
      if (isManual) setIsRefreshing(true);
      setLoadError(null);
      try {
        const data = await meetingService.getMyMeetings('all');
        const total = (data.total?.hosted || 0) + (data.total?.invited || 0);
        setMetrics({
          total,
          upcoming: data.total?.upcoming || 0,
          active: data.total?.active || 0,
          history: data.total?.history || 0,
        });

        const merged = [...(data.active || []), ...(data.history || [])];
        const uniqueMap = new Map<string, Meeting>();
        merged.forEach((m) => uniqueMap.set(m.id, m));
        const candidates = Array.from(uniqueMap.values()).filter((m) => m.analyticsEnabled !== false);
        setMeetings(candidates);

        if (candidates.length > 0) {
          const nextId = selectedMeetingId || candidates[0].id;
          setSelectedMeetingId(nextId);
          await fetchAnalyticsForMeeting(nextId);
        }
        if (isManual) toast.success('Analytics refreshed');
      } catch {
        setLoadError('Failed to retrieve analytics telemetry from server.');
      } finally {
        setLoading(false);
        if (isManual) setIsRefreshing(false);
      }
    },
    [fetchAnalyticsForMeeting, selectedMeetingId]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchMetrics();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchMetrics]);

  const handleMeetingSelect = async (id: string) => {
    setSelectedMeetingId(id);
    await fetchAnalyticsForMeeting(id);
  };

  const timelineSummary = summarizeTimelineBuckets(analyticsData?.timeline || []);

  return (
    <div className="w-full flex flex-col gap-6">
      <header className="flex flex-col lg:flex-row justify-between items-start lg:items-end gap-4 pb-6 border-b border-[var(--border-hairline)]">
        <div>
          <p className="text-[12px] font-mono uppercase tracking-[0.05em] text-[var(--ink-muted)] mb-1">
            TimescaleDB telemetry estimates
          </p>
          <h1 className="text-[clamp(1.5rem,1.3vw+1rem,2rem)] font-semibold tracking-[-0.025em]">
            Attention &amp; Session Analytics
          </h1>
          <p className="text-[13px] font-mono text-[var(--ink-muted)] tabular-nums mt-1">
            {loading ? 'Loading inventory...' : `${metrics.total} total · ${metrics.active} active · ${metrics.upcoming} upcoming · ${metrics.history} ended`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 w-full min-w-0 lg:w-auto">
          {meetings.length > 0 && (
            <div className="flex items-center gap-2 w-full sm:w-auto min-w-0 flex-1 sm:flex-initial">
              <label htmlFor={selectId} className="text-[12px] font-mono text-[var(--ink-muted)] shrink-0">
                Session:
              </label>
              <select
                id={selectId}
                value={selectedMeetingId}
                onChange={(e) => void handleMeetingSelect(e.target.value)}
                className="min-h-[44px] min-w-0 w-full sm:w-64 bg-[var(--surface-1)] border border-[var(--border-control)] rounded-sm px-3 text-[13px] text-[var(--ink-primary)] truncate"
              >
                {meetings.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.title} ({m.status})
                  </option>
                ))}
              </select>
            </div>
          )}

          <Button type="button" variant="secondary" onClick={() => void fetchMetrics(true)} disabled={isRefreshing}>
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Refresh</span>
          </Button>
        </div>
      </header>

      {loadError && (
        <ErrorBanner
          title="Analytics request failed"
          message={loadError}
          onRetry={() => void fetchMetrics(true)}
        />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Main Attention Trend Timeline (8 Cols) */}
        <section
          aria-labelledby="timeline-chart-heading"
          className="lg:col-span-8 p-5 rounded-md bg-[var(--surface-1)] border border-[var(--border-hairline)] flex flex-col gap-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 id="timeline-chart-heading" className="text-[16px] font-semibold text-[var(--ink-primary)]">
                30-Second Attention Trend (Estimate)
              </h2>
              <p className="text-[12px] font-mono text-[var(--ink-muted)] tabular-nums mt-0.5">
                {timelineSummary.totalIntervals} intervals · {timelineSummary.totalSamples} consented samples
              </p>
            </div>

            <div className="flex items-center gap-2">
              <Badge tone={timelineSummary.overallBand.tone}>
                {timelineSummary.overallBand.shortLabel}
              </Badge>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setShowTableView((v) => !v)}
                aria-pressed={showTableView}
              >
                <Table className="w-4 h-4" aria-hidden="true" />
                <span>{showTableView ? 'Chart view' : 'Data table'}</span>
              </Button>
            </div>
          </div>

          {loadingChart ? (
            <Skeleton className="h-56 w-full" />
          ) : timelineSummary.totalIntervals === 0 ? (
            <EmptyState
              title="No telemetry samples for this session"
              description="Consented focus estimates appear once participants spend at least 30 seconds in a meeting with Focus Detection enabled."
            />
          ) : showTableView ? (
            <div className="overflow-x-auto max-h-64 rounded-sm border border-[var(--border-hairline)]">
              <table className="w-full text-left text-[12px] font-mono border-collapse">
                <thead>
                  <tr className="border-b border-[var(--border-hairline)] bg-[var(--surface-2)] text-[var(--ink-muted)]">
                    <th className="p-2.5">Interval</th>
                    <th className="p-2.5">Estimated Band</th>
                    <th className="p-2.5">Samples</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)] tabular-nums">
                  {timelineSummary.bars.map((bar, idx) => (
                    <tr key={idx}>
                      <td className="p-2.5 text-[var(--ink-primary)]">
                        {new Date(bar.bucket).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                      </td>
                      <td className="p-2.5">
                        <Badge tone={bar.band.tone}>{bar.band.label}</Badge>
                      </td>
                      <td className="p-2.5 text-[var(--ink-muted)]">{bar.sampleCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="flex flex-col gap-2 pt-2">
              <div
                className="flex items-end gap-1.5 h-48 border-b border-[var(--border-hairline)] pb-2 px-1"
                role="img"
                aria-label={`Timeline chart showing ${timelineSummary.totalIntervals} intervals averaging ${timelineSummary.overallBand.shortLabel}`}
              >
                {timelineSummary.bars.map((bar, idx) => (
                  <div
                    key={idx}
                    className="flex-1 flex flex-col items-center justify-end h-full"
                    title={`${new Date(bar.bucket).toLocaleTimeString()} · ${bar.band.label} (${bar.sampleCount} samples)`}
                  >
                    <div
                      className="w-full max-w-[20px] rounded-t-xs transition-[height] duration-[240ms]"
                      style={{
                        height: `${bar.heightPct}%`,
                        backgroundColor: BAND_BAR_COLOR[bar.band.key],
                      }}
                    />
                  </div>
                ))}
              </div>
              <div className="flex justify-between text-[11px] text-[var(--ink-muted)] font-mono tabular-nums">
                <span>
                  {new Date(timelineSummary.bars[0].bucket).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
                <span>{timelineSummary.totalIntervals} intervals</span>
                <span>
                  {new Date(
                    timelineSummary.bars[timelineSummary.bars.length - 1].bucket
                  ).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
            </div>
          )}
        </section>

        {/* Right 4 Columns: Coarse Participant Estimate Bands & Dip Windows */}
        <section
          aria-labelledby="segments-heading"
          className="lg:col-span-4 p-5 rounded-md bg-[var(--surface-1)] border border-[var(--border-hairline)] flex flex-col gap-4"
        >
          <h2 id="segments-heading" className="text-[16px] font-semibold text-[var(--ink-primary)]">
            Participation &amp; Dip Windows
          </h2>

          {loadingChart ? (
            <Skeleton className="h-56 w-full" />
          ) : analyticsData &&
            (analyticsData.participants?.length || analyticsData.low_engagement_segments.length) ? (
            <div className="flex flex-col gap-5">
              {analyticsData.participants && analyticsData.participants.length > 0 && (
                <div className="flex flex-col gap-2">
                  <p className="text-[11px] font-mono uppercase tracking-[0.05em] text-[var(--ink-muted)]">
                    Host visibility (coarse estimate bands)
                  </p>
                  {analyticsData.participants.map((p) => {
                    const pBand = getAttentionBand(Number(p.avg_score));
                    return (
                      <div
                        key={p.participant_id}
                        className="p-2.5 rounded-sm bg-[var(--surface-2)] border border-[var(--border-hairline)] flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-[13px] font-medium text-[var(--ink-primary)] truncate">
                            @{p.participant_id}
                          </div>
                          <div className="text-[11px] font-mono text-[var(--ink-muted)] tabular-nums">
                            {p.total_events} samples
                          </div>
                        </div>
                        <Badge tone={pBand.tone}>{pBand.shortLabel}</Badge>
                      </div>
                    );
                  })}
                </div>
              )}

              {analyticsData.low_engagement_segments.length > 0 && (
                <div className="flex flex-col gap-2">
                  <p className="text-[11px] font-mono uppercase tracking-[0.05em] text-[var(--ink-muted)] flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 text-[var(--status-warning)]" aria-hidden="true" />
                    Lowest 2-minute windows
                  </p>
                  {analyticsData.low_engagement_segments.map((seg, idx) => {
                    const segBand = getAttentionBand(Number(seg.avg_score));
                    return (
                      <div
                        key={idx}
                        className="p-2.5 rounded-sm bg-[var(--surface-2)] border border-[var(--border-hairline)] flex items-center justify-between text-[12px] font-mono tabular-nums"
                      >
                        <span className="text-[var(--ink-primary)]">
                          {new Date(seg.segment).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                        <Badge tone={segBand.tone}>{segBand.shortLabel}</Badge>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <p className="text-[13px] text-[var(--ink-muted)] py-6">
              Select a completed or active session above to inspect anonymized dip windows and estimate bands.
            </p>
          )}
        </section>
      </div>
    </div>
  );
};

export default Analytics;
