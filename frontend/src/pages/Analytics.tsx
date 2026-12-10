import { useEffect, useState, useCallback } from 'react';
import { motion } from 'framer-motion';
import { BarChart2, TrendingUp, Users, Calendar, Activity, RefreshCw, AlertTriangle } from 'lucide-react';
import { meetingService } from '../services/meetingService';
import { useAuthStore } from '../store/authStore';
import type { Meeting } from '../types';
import toast from 'react-hot-toast';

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

const Analytics = () => {
  const token = useAuthStore((state) => state.token);
  const [metrics, setMetrics] = useState({ total: 0, upcoming: 0, active: 0, history: 0 });
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [selectedMeetingId, setSelectedMeetingId] = useState<string>('');
  const [analyticsData, setAnalyticsData] = useState<MeetingAnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingChart, setLoadingChart] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const fetchAnalyticsForMeeting = useCallback(async (meetingId: string) => {
    if (!meetingId || !token) return;
    setLoadingChart(true);
    try {
      const baseUrl = import.meta.env.VITE_ANALYSIS_URL || '';
      const res = await fetch(`${baseUrl}/api/analytics/meeting/${meetingId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const json = await res.json();
        setAnalyticsData(json);
      } else {
        setAnalyticsData(null);
      }
    } catch {
      setAnalyticsData(null);
    } finally {
      setLoadingChart(false);
    }
  }, [token]);

  const fetchMetrics = useCallback(async (isManual = false) => {
    if (isManual) setIsRefreshing(true);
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
      toast.error('Failed to load analytics metrics');
    } finally {
      setLoading(false);
      if (isManual) setIsRefreshing(false);
    }
  }, [fetchAnalyticsForMeeting, selectedMeetingId]);

  useEffect(() => {
    const timer = setTimeout(() => { void fetchMetrics(); }, 0);
    return () => clearTimeout(timer);
  }, [fetchMetrics]);

  const handleMeetingSelect = async (id: string) => {
    setSelectedMeetingId(id);
    await fetchAnalyticsForMeeting(id);
  };

  const stats = [
    { label: 'Total Meetings', value: loading ? '--' : metrics.total.toString(), icon: <BarChart2 className="w-5 h-5" />, color: 'text-nexus-primary' },
    { label: 'Upcoming Scheduled', value: loading ? '--' : metrics.upcoming.toString(), icon: <Calendar className="w-5 h-5" />, color: 'text-nexus-cyan' },
    { label: 'Active Live', value: loading ? '--' : metrics.active.toString(), icon: <Activity className="w-5 h-5" />, color: 'text-nexus-success' },
    { label: 'Completed Debriefs', value: loading ? '--' : metrics.history.toString(), icon: <TrendingUp className="w-5 h-5" />, color: 'text-nexus-warning' },
  ];

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="w-full">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Analytics & Intelligence</h1>
          <p className="text-nexus-muted mt-1">Real-time metrics and AI debrief insights across your meetings.</p>
        </div>
        <div className="flex items-center gap-3">
          {meetings.length > 0 && (
            <select
              value={selectedMeetingId}
              onChange={(e) => handleMeetingSelect(e.target.value)}
              className="bg-black/40 border border-nexus-border rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-nexus-primary"
            >
              {meetings.map((m) => (
                <option key={m.id} value={m.id}>{m.title} ({m.status})</option>
              ))}
            </select>
          )}
          <button
            onClick={() => fetchMetrics(true)}
            disabled={isRefreshing}
            className="flex items-center gap-2 px-3 py-1.5 text-xs text-nexus-muted hover:text-white bg-white/5 hover:bg-white/10 rounded-lg border border-white/5 transition-all"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {stats.map((stat, idx) => (
          <motion.div
            key={stat.label}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.1 }}
            className="glass-panel p-6 rounded-2xl border border-white/5"
          >
            <div className={`w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center mb-3 ${stat.color}`}>
              {stat.icon}
            </div>
            <div className="text-3xl font-bold font-mono mb-1">{stat.value}</div>
            <div className="text-sm text-nexus-muted">{stat.label}</div>
          </motion.div>
        ))}
      </div>

      {/* Main Content */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Focus Trends */}
        <div className="glass-panel p-6 rounded-2xl border border-white/5">
          <h3 className="text-lg font-bold flex items-center gap-2 mb-4">
            <Activity className="w-5 h-5 text-nexus-primary" /> Focus Score Timeline (30s Buckets)
          </h3>
          {loadingChart ? (
            <div className="h-52 flex items-center justify-center text-nexus-muted text-sm">Loading focus timeline...</div>
          ) : analyticsData && analyticsData.timeline.length > 0 ? (
            <div className="h-52 flex flex-col justify-end gap-2 pt-4">
              <div className="flex items-end gap-1.5 h-40 border-b border-white/10 pb-2 px-1">
                {analyticsData.timeline.map((pt, idx) => {
                  const pct = Math.max(4, Math.min(100, Math.round(Number(pt.avg_score) || 0)));
                  const barColor = pct >= 70 ? 'bg-nexus-primary' : pct >= 45 ? 'bg-nexus-warning' : 'bg-nexus-danger';
                  return (
                    <div
                      key={idx}
                      className="flex-1 flex flex-col items-center justify-end h-full group relative"
                      title={`${new Date(pt.bucket).toLocaleTimeString()} — Avg ${pct}% (${pt.sample_count} samples)`}
                    >
                      <div className={`w-full max-w-[24px] ${barColor} rounded-t transition-all`} style={{ height: `${pct}%` }} />
                    </div>
                  );
                })}
              </div>
              <div className="flex justify-between text-[11px] text-nexus-muted font-mono">
                <span>{new Date(analyticsData.timeline[0].bucket).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                <span>{analyticsData.timeline.length} intervals</span>
                <span>{new Date(analyticsData.timeline[analyticsData.timeline.length - 1].bucket).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
              </div>
            </div>
          ) : (
            <div className="h-52 flex items-center justify-center border border-dashed border-white/10 rounded-xl p-6 text-center">
              <p className="text-nexus-muted text-sm">No telemetry samples recorded yet for this meeting.</p>
            </div>
          )}
        </div>

        {/* Low Engagement & Per-Participant Breakdown */}
        <div className="glass-panel p-6 rounded-2xl border border-white/5">
          <h3 className="text-lg font-bold flex items-center gap-2 mb-4">
            <Users className="w-5 h-5 text-nexus-cyan" /> Participation & Dip Segments
          </h3>
          {loadingChart ? (
            <div className="h-52 flex items-center justify-center text-nexus-muted text-sm">Loading breakdown...</div>
          ) : analyticsData && (analyticsData.participants?.length || analyticsData.low_engagement_segments.length) ? (
            <div className="space-y-4 max-h-52 overflow-y-auto pr-1">
              {analyticsData.participants && analyticsData.participants.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs uppercase tracking-wider text-nexus-muted font-semibold">Participant Focus Averages (Host View)</p>
                  {analyticsData.participants.map((p) => (
                    <div key={p.participant_id} className="flex items-center justify-between p-2.5 rounded-lg bg-white/5 border border-white/5 text-xs">
                      <span className="font-medium text-white">@{p.participant_id}</span>
                      <div className="flex items-center gap-3 font-mono">
                        <span className="text-nexus-cyan">{Math.round(Number(p.avg_score) || 0)}% avg</span>
                        <span className="text-nexus-muted">{p.total_events} samples</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {analyticsData.low_engagement_segments.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs uppercase tracking-wider text-nexus-muted font-semibold flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 text-nexus-warning" /> Lowest-Engagement 2m Windows
                  </p>
                  {analyticsData.low_engagement_segments.map((seg, idx) => (
                    <div key={idx} className="flex items-center justify-between p-2 rounded-lg bg-white/5 text-xs font-mono">
                      <span className="text-nexus-muted">{new Date(seg.segment).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      <span className="text-nexus-warning font-semibold">{Math.round(Number(seg.avg_score) || 0)}%</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="h-52 flex items-center justify-center border border-dashed border-white/10 rounded-xl p-6 text-center">
              <p className="text-nexus-muted text-sm">Select an active or completed AI meeting above to inspect engagement metrics.</p>
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
};

export default Analytics;
