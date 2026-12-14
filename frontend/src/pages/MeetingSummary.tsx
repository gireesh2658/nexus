import { useEffect, useId, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../services/api';
import { meetingService } from '../services/meetingService';
import { ChevronLeft, Send, Clock, CalendarPlus, Share2, Search, Sun, Moon } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { CreateMeetingModal } from '../components/meeting/CreateMeetingModal';
import { EmptyState, ErrorBanner, Skeleton } from '../components/ui/States';
import { NexusMark } from '../components/icons/NexusIcons';
import { useThemeStore } from '../store/themeStore';
import {
  filterTranscriptLines,
  formatDebriefMarkdown,
  parseActionItems,
  sortSpeakingShare,
} from '../utils/summaryHelpers';
import toast from 'react-hot-toast';

interface SummaryData {
  summary: {
    id?: string;
    _id?: string;
    summaryText?: string | null;
    summary?: string;
    decisions?: string[];
    actionItems?: { task: string; owner: string; deadline: string }[] | string[];
    followUpEmail?: string | null;
    generatedAt?: string;
    status?: string;
    modelUsed?: string | null;
  };
  transcript: {
    userName: string;
    text: string;
    formattedTime: string;
  }[];
  actualDurationSecs?: number;
  actualStartTime?: string;
  actualEndTime?: string;
  speakingPercentages?: { name: string; percentage: number }[];
  meetingTitle?: string;
}

const formatDuration = (secs: number) => {
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
};

const MeetingSummaryPage = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { theme, toggleTheme } = useThemeStore();
  const transcriptSearchId = useId();

  const [data, setData] = useState<SummaryData | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isFollowUpModalOpen, setIsFollowUpModalOpen] = useState(false);
  const [transcriptQuery, setTranscriptQuery] = useState('');

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const fetchSummary = async () => {
      try {
        const res = await api.get(`/meetings/${id}/summary`);
        setData(res.data);
        setErrorMsg(null);
        if (
          res.data?.summary?.status &&
          ['PENDING', 'PROCESSING', 'RETRYABLE'].includes(res.data.summary.status)
        ) {
          timer = setTimeout(fetchSummary, 2500);
        }
      } catch {
        setErrorMsg('Failed to retrieve meeting debrief.');
      } finally {
        setLoading(false);
      }
    };
    void fetchSummary();
    return () => clearTimeout(timer);
  }, [id]);

  const handleShareNotes = async () => {
    if (!data?.summary) return;
    const summaryText = data.summary.summaryText || data.summary.summary || 'Summary in progress...';
    const actions = parseActionItems(data.summary.actionItems || []);
    const formatted = formatDebriefMarkdown({
      title: data.meetingTitle,
      summaryText,
      decisions: data.summary.decisions || [],
      actionItems: actions,
    });
    try {
      await navigator.clipboard.writeText(formatted);
      toast.success('Debrief notes copied to clipboard');
    } catch {
      toast.error('Failed to copy debrief');
    }
  };

  const handleCopyEmail = async () => {
    if (!data?.summary?.followUpEmail) return;
    try {
      await navigator.clipboard.writeText(data.summary.followUpEmail);
      toast.success('Follow-up email copied');
    } catch {
      toast.error('Failed to copy email');
    }
  };

  const handleScheduleFollowUp = async (formData: {
    title: string;
    participantUsernames: string[];
    scheduledAt: string;
    scheduledDurationMins: number;
    description?: string;
    waitingRoomEnabled?: boolean;
  }) => {
    await meetingService.createMeeting(formData);
    toast.success('Follow-up meeting scheduled');
    setIsFollowUpModalOpen(false);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--surface-canvas)] text-[var(--ink-primary)] p-6">
        <div className="max-w-5xl mx-auto flex flex-col gap-6 pt-8">
          <Skeleton className="h-12 w-2/3" />
          <Skeleton className="h-44 w-full" />
          <Skeleton className="h-44 w-full" />
        </div>
      </div>
    );
  }

  if (errorMsg || !data || !data.summary) {
    return (
      <div className="min-h-screen bg-[var(--surface-canvas)] text-[var(--ink-primary)] p-6 flex items-center justify-center">
        <div className="max-w-lg w-full flex flex-col gap-4">
          {errorMsg ? (
            <ErrorBanner title="Debrief unavailable" message={errorMsg} onRetry={() => navigate(0)} />
          ) : (
            <EmptyState
              title="No debrief generated yet"
              description="This session has not ended cleanly or no spoken speech was captured."
              actionLabel="Return to dashboard"
              onAction={() => navigate('/dashboard')}
            />
          )}
        </div>
      </div>
    );
  }

  const actions = parseActionItems(data.summary.actionItems || []);
  const sortedSpeaking = sortSpeakingShare(data.speakingPercentages || []);
  const filteredTranscript = filterTranscriptLines(data.transcript || [], transcriptQuery);
  const status = data.summary.status || 'COMPLETED';
  const summaryText =
    status === 'FAILED'
      ? 'Summary synthesis did not complete within retry bounds. Review the persisted transcript below.'
      : data.summary.summaryText || data.summary.summary || 'Generating structured summary from persisted transcript...';

  return (
    <div className="min-h-screen bg-[var(--surface-canvas)] text-[var(--ink-primary)] pb-16">
      {/* Header Bar */}
      <header className="border-b border-[var(--border-hairline)] bg-[var(--surface-1)]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className="min-h-[44px] px-2 -ml-2 rounded-sm inline-flex items-center gap-1.5 text-[14px] font-medium text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to overview</span>
          </button>

          <div className="flex items-center gap-2">
            <NexusMark className="w-5 h-5 hidden sm:block" />
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              className="min-w-[44px] min-h-[44px] rounded-sm border border-[var(--border-control)] bg-[var(--surface-2)] inline-flex items-center justify-center cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 flex flex-col gap-8">
        {/* Title Row */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[var(--border-hairline)]">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <Badge tone={status === 'FAILED' ? 'danger' : status === 'COMPLETED' ? 'success' : 'live'}>
                {status}
              </Badge>
              <Badge tone="neutral">{data.summary.modelUsed || 'Google Gemini'}</Badge>
              {data.actualDurationSecs !== undefined && (
                <span className="inline-flex items-center gap-1.5 text-[12px] font-mono text-[var(--ink-muted)] tabular-nums">
                  <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                  {formatDuration(data.actualDurationSecs)}
                </span>
              )}
            </div>
            <h1 className="text-[clamp(1.5rem,1.3vw+1rem,2.125rem)] font-semibold tracking-[-0.025em]">
              {data.meetingTitle || 'Meeting Intelligence Debrief'}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button variant="secondary" onClick={() => void handleShareNotes()}>
              <Share2 className="w-4 h-4" aria-hidden="true" />
              <span>Copy notes</span>
            </Button>
            <Button variant="primary" onClick={() => setIsFollowUpModalOpen(true)}>
              <CalendarPlus className="w-4 h-4" aria-hidden="true" />
              <span>Schedule follow-up</span>
            </Button>
          </div>
        </div>

        {/* 8 : 4 Editorial Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left 8 Cols: Synthesis, Decisions, Action Items */}
          <div className="lg:col-span-8 flex flex-col gap-6">
            <section
              aria-labelledby="summary-exec-heading"
              className="p-6 rounded-md bg-[var(--surface-1)] border border-[var(--border-hairline)]"
            >
              <h2
                id="summary-exec-heading"
                className="text-[12px] font-mono uppercase tracking-[0.06em] text-[var(--ink-muted)] mb-3"
              >
                Executive summary
              </h2>
              <p className="text-[15px] leading-[1.65] text-[var(--ink-primary)] max-w-[65ch]">
                {summaryText}
              </p>
            </section>

            <section
              aria-labelledby="summary-decisions-heading"
              className="p-6 rounded-md bg-[var(--surface-1)] border border-[var(--border-hairline)]"
            >
              <h2
                id="summary-decisions-heading"
                className="text-[12px] font-mono uppercase tracking-[0.06em] text-[var(--ink-muted)] mb-4"
              >
                Key decisions ({(data.summary.decisions || []).length})
              </h2>
              {(data.summary.decisions || []).length === 0 ? (
                <p className="text-[14px] text-[var(--ink-muted)]">No decisions extracted from this transcript.</p>
              ) : (
                <ol className="flex flex-col divide-y divide-[var(--border-hairline)]">
                  {(data.summary.decisions || []).map((decision, i) => (
                    <li key={i} className="py-3 first:pt-0 last:pb-0 flex items-baseline gap-3">
                      <span className="text-[12px] font-mono text-[var(--ink-muted)] tabular-nums shrink-0">
                        {String(i + 1).padStart(2, '0')}
                      </span>
                      <span className="text-[14px] text-[var(--ink-primary)] leading-relaxed">{decision}</span>
                    </li>
                  ))}
                </ol>
              )}
            </section>

            <section
              aria-labelledby="summary-actions-heading"
              className="p-6 rounded-md bg-[var(--surface-1)] border border-[var(--border-hairline)]"
            >
              <h2
                id="summary-actions-heading"
                className="text-[12px] font-mono uppercase tracking-[0.06em] text-[var(--ink-muted)] mb-4"
              >
                Action items ({actions.length})
              </h2>
              {actions.length === 0 ? (
                <p className="text-[14px] text-[var(--ink-muted)]">No concrete action items extracted.</p>
              ) : (
                <div className="divide-y divide-[var(--border-hairline)] border border-[var(--border-hairline)] rounded-sm bg-[var(--surface-2)]">
                  {actions.map((item, i) => (
                    <div key={i} className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <div className="text-[14px] font-medium text-[var(--ink-primary)]">{item.task}</div>
                        <div className="text-[12px] text-[var(--ink-muted)] mt-0.5">Owner: {item.owner}</div>
                      </div>
                      <Badge tone="neutral">{item.deadline}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {sortedSpeaking.length > 0 && (
              <section
                aria-labelledby="summary-speaking-heading"
                className="p-6 rounded-md bg-[var(--surface-1)] border border-[var(--border-hairline)]"
              >
                <h2
                  id="summary-speaking-heading"
                  className="text-[12px] font-mono uppercase tracking-[0.06em] text-[var(--ink-muted)] mb-4"
                >
                  Speaking balance (word share estimate)
                </h2>
                <div className="flex flex-col gap-3">
                  {sortedSpeaking.map((stat, i) => (
                    <div key={i} className="flex items-center gap-3">
                      <span className="w-32 text-[13px] font-medium text-[var(--ink-primary)] truncate">
                        {stat.name}
                      </span>
                      <div className="flex-1 h-2 rounded-xs bg-[var(--surface-2)] border border-[var(--border-hairline)] overflow-hidden">
                        <div
                          className="h-full bg-[var(--ink-primary)]"
                          style={{ width: `${stat.percentage}%` }}
                        />
                      </div>
                      <span className="w-12 text-right text-[12px] font-mono text-[var(--ink-muted)] tabular-nums">
                        {stat.percentage}%
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>

          {/* Right 4 Cols: Email Draft + Searchable Transcript */}
          <aside className="lg:col-span-4 flex flex-col gap-6">
            <section
              aria-labelledby="summary-email-heading"
              className="p-5 rounded-md bg-[var(--surface-1)] border border-[var(--border-hairline)] flex flex-col gap-3"
            >
              <div className="flex items-center justify-between">
                <h2
                  id="summary-email-heading"
                  className="text-[12px] font-mono uppercase tracking-[0.06em] text-[var(--ink-muted)] flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" aria-hidden="true" />
                  Follow-up draft
                </h2>
                {data.summary.followUpEmail && (
                  <Button variant="secondary" onClick={() => void handleCopyEmail()}>
                    Copy draft
                  </Button>
                )}
              </div>
              <pre className="p-3 rounded-sm bg-[var(--surface-2)] border border-[var(--border-hairline)] font-mono text-[12px] text-[var(--ink-primary)] whitespace-pre-wrap leading-relaxed max-h-60 overflow-y-auto">
                {data.summary.followUpEmail || 'No follow-up draft generated.'}
              </pre>
            </section>

            <section
              id="raw-transcript"
              aria-labelledby="summary-transcript-heading"
              className="p-5 rounded-md bg-[var(--surface-1)] border border-[var(--border-hairline)] flex flex-col gap-3 h-[480px]"
            >
              <div className="flex items-center justify-between gap-2">
                <h2
                  id="summary-transcript-heading"
                  className="text-[12px] font-mono uppercase tracking-[0.06em] text-[var(--ink-muted)]"
                >
                  Transcript ({filteredTranscript.length})
                </h2>
              </div>

              <div className="relative">
                <label htmlFor={transcriptSearchId} className="sr-only">
                  Filter transcript
                </label>
                <Search
                  className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ink-muted)] pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id={transcriptSearchId}
                  type="search"
                  placeholder="Filter speaker or keyword..."
                  value={transcriptQuery}
                  onChange={(e) => setTranscriptQuery(e.target.value)}
                  className="w-full min-h-[40px] bg-[var(--surface-2)] border border-[var(--border-control)] rounded-sm pl-9 pr-3 text-[13px] text-[var(--ink-primary)] placeholder:text-[var(--ink-placeholder)]"
                />
              </div>

              <div className="flex-1 overflow-y-auto flex flex-col gap-2 pr-1">
                {filteredTranscript.length === 0 ? (
                  <p className="text-[13px] text-[var(--ink-muted)] py-6 text-center">
                    {transcriptQuery ? 'No lines match filter.' : 'No spoken transcript recorded.'}
                  </p>
                ) : (
                  filteredTranscript.map((line, i) => (
                    <div
                      key={i}
                      className="p-2.5 rounded-sm bg-[var(--surface-2)] border border-[var(--border-hairline)]"
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-[12px] font-medium text-[var(--ink-primary)]">
                          {line.userName}
                        </span>
                        <span className="text-[11px] font-mono text-[var(--ink-muted)] tabular-nums">
                          {line.formattedTime}
                        </span>
                      </div>
                      <p className="text-[13px] text-[var(--ink-muted)] leading-snug">{line.text}</p>
                    </div>
                  ))
                )}
              </div>
            </section>
          </aside>
        </div>
      </main>

      <CreateMeetingModal
        isOpen={isFollowUpModalOpen}
        onClose={() => setIsFollowUpModalOpen(false)}
        onSubmit={handleScheduleFollowUp}
      />
    </div>
  );
};

export default MeetingSummaryPage;
