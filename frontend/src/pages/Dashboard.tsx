import { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Keyboard, RefreshCw, ArrowRight, Clock, Users } from 'lucide-react';
import { useAuthStore } from '../store/authStore';
import { useThemeStore } from '../store/themeStore';
import { meetingService } from '../services/meetingService';
import type { Meeting } from '../types';
import toast from 'react-hot-toast';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { EmptyState, ErrorBanner, Skeleton } from '../components/ui/States';
import { CreateMeetingModal } from '../components/meeting/CreateMeetingModal';
import { JoinCodeModal } from '../components/meeting/JoinCodeModal';
import {
  formatRelativeCountdown,
  partitionUpcomingMeetings,
  resolveMediaPermissionStatus,
  type MediaPermissionStatus,
} from '../utils/scheduleHelpers';

const getGreeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
};

const PERMISSION_META: Record<
  MediaPermissionStatus,
  { label: string; tone: 'success' | 'warning' | 'neutral' }
> = {
  granted: { label: 'Granted', tone: 'success' },
  denied: { label: 'Blocked', tone: 'warning' },
  prompt: { label: 'Ask in lobby', tone: 'neutral' },
  unknown: { label: 'Unknown', tone: 'neutral' },
};

const Dashboard = () => {
  const { user } = useAuthStore();
  const shortcutsEnabled = useThemeStore((s) => s.shortcutsEnabled);
  const navigate = useNavigate();

  const [upcomingMeetings, setUpcomingMeetings] = useState<Meeting[]>([]);
  const [recentEnded, setRecentEnded] = useState<Meeting | null>(null);
  const [permissionState, setPermissionState] = useState<MediaPermissionStatus>('unknown');
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isJoinCodeModalOpen, setIsJoinCodeModalOpen] = useState(false);

  const fetchMeetings = useCallback(async (isManualRefresh = false) => {
    if (isManualRefresh) setIsRefreshing(true);
    setLoadError(null);
    try {
      const data = await meetingService.getMyMeetings('all');
      const isTerminal = (m: Meeting) =>
        m.status === 'ended' || m.status === 'expired' || m.status === 'cancelled';

      const upcomingList = (data.upcoming || [...(data.hosted || []), ...(data.invited || [])])
        .filter((m) => !isTerminal(m))
        .sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime());

      const uniqueUpcoming = Array.from(new Map(upcomingList.map((m) => [m.id, m])).values());
      setUpcomingMeetings(uniqueUpcoming);

      const endedList = (data.history || [...(data.hosted || []), ...(data.invited || [])])
        .filter((m) => m.status === 'ended')
        .sort((a, b) => new Date(b.scheduledAt).getTime() - new Date(a.scheduledAt).getTime());
      setRecentEnded(endedList[0] || null);

      if (isManualRefresh) toast.success('Schedule updated');
    } catch {
      setLoadError('Unable to load your meeting schedule. Verify server connectivity and retry.');
    } finally {
      setIsLoading(false);
      if (isManualRefresh) setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const initial = setTimeout(() => {
      void fetchMeetings();
      void resolveMediaPermissionStatus().then(setPermissionState);
    }, 0);
    const interval = setInterval(() => {
      void fetchMeetings();
    }, 60000);
    return () => {
      clearTimeout(initial);
      clearInterval(interval);
    };
  }, [fetchMeetings]);

  const handleCreateMeeting = async (data: {
    title: string;
    participantUsernames: string[];
    scheduledAt: string;
    scheduledDurationMins: number;
    description?: string;
    waitingRoomEnabled?: boolean;
  }) => {
    const res = await meetingService.createMeeting(data);
    toast.success('Meeting created');
    await fetchMeetings();

    const isInstant = Math.abs(new Date(data.scheduledAt).getTime() - Date.now()) < 60000;
    if (isInstant && res.meeting?.roomCode) {
      navigate(`/lobby/${res.meeting.roomCode}`);
    }
  };

  const handleJoin = (meeting: Meeting) => {
    if (meeting.status === 'ended') {
      navigate(`/meeting/${meeting.id}/summary`);
      return;
    }
    if (meeting.status === 'expired' || meeting.status === 'cancelled') {
      toast.error(`This meeting is ${meeting.status}.`);
      void fetchMeetings();
      return;
    }
    navigate(`/lobby/${meeting.roomCode}`);
  };

  const todayLabel = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  const { spotlight, queue } = partitionUpcomingMeetings(upcomingMeetings);
  const permBadge = PERMISSION_META[permissionState];

  return (
    <div className="w-full flex flex-col gap-8">
      {/* Compact Header + Actions */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[var(--border-hairline)]">
        <div>
          <p className="text-[12px] font-mono uppercase tracking-[0.05em] text-[var(--ink-muted)] mb-1">
            {todayLabel}
          </p>
          <h1 className="text-[clamp(1.5rem,1.3vw+1rem,2rem)] font-semibold tracking-[-0.025em] text-[var(--ink-primary)]">
            {getGreeting()}, {user?.name || 'Member'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            type="button"
            variant="ghost"
            onClick={() => void fetchMeetings(true)}
            disabled={isRefreshing}
            aria-label="Refresh schedule"
          >
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Refresh</span>
          </Button>
          <Button
            type="button"
            variant="secondary"
            onClick={() => setIsJoinCodeModalOpen(true)}
          >
            <Keyboard className="w-4 h-4" aria-hidden="true" />
            <span>Join with code</span>
          </Button>
          <Button type="button" variant="primary" onClick={() => setIsModalOpen(true)}>
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>New meeting</span>
          </Button>
        </div>
      </header>

      {loadError && (
        <ErrorBanner
          title="Schedule unavailable"
          message={loadError}
          onRetry={() => void fetchMeetings(true)}
        />
      )}

      {/* Asymmetric 7 : 5 Command Deck */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left 7 Columns: Spotlight + Chronological Schedule */}
        <section aria-labelledby="schedule-heading" className="lg:col-span-7 flex flex-col gap-5">
          <div className="flex items-center justify-between">
            <h2 id="schedule-heading" className="text-[13px] font-mono uppercase tracking-[0.05em] text-[var(--ink-muted)]">
              Upcoming schedule ({upcomingMeetings.length})
            </h2>
            <Link
              to="/meetings"
              className="text-[13px] font-medium text-[var(--ink-primary)] underline underline-offset-4 hover:text-[var(--ink-muted)]"
            >
              View all meetings
            </Link>
          </div>

          {isLoading ? (
            <div className="flex flex-col gap-3">
              <Skeleton className="h-36 w-full" />
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-20 w-full" />
            </div>
          ) : upcomingMeetings.length === 0 ? (
            <EmptyState
              title="No sessions scheduled"
              description="Launch an instant invite-only room or schedule a time for your team."
              actionLabel="New meeting"
              onAction={() => setIsModalOpen(true)}
            />
          ) : (
            <div className="flex flex-col gap-4">
              {/* Spotlight Session Card */}
              {spotlight && (
                <div className="p-5 rounded-md bg-[var(--surface-1)] border border-[var(--border-control)] shadow-matte flex flex-col gap-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge tone={spotlight.status === 'active' ? 'live' : 'warning'}>
                      {spotlight.status === 'active'
                        ? 'Live session'
                        : formatRelativeCountdown(new Date(spotlight.scheduledAt).getTime())}
                    </Badge>
                    <span className="text-[12px] font-mono text-[var(--ink-muted)] tabular-nums">
                      ROOM {spotlight.roomCode}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-[18px] font-semibold text-[var(--ink-primary)]">
                      {spotlight.title}
                    </h3>
                    <div className="mt-1.5 flex flex-wrap items-center gap-4 text-[13px] text-[var(--ink-muted)] font-mono tabular-nums">
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                        {new Date(spotlight.scheduledAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}{' '}
                        ({spotlight.scheduledDurationMins}m)
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5" aria-hidden="true" />
                        {spotlight.hostId === user?.id
                          ? `${spotlight.participantUsernames?.length || 0} invited`
                          : 'Invited'}
                      </span>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-3">
                    <span className="text-[12px] text-[var(--ink-muted)]">
                      {spotlight.waitingRoomEnabled ? 'Waiting room enabled' : 'Direct invite entry'}
                    </span>
                    <Button type="button" onClick={() => handleJoin(spotlight)}>
                      <span>Enter lobby</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              )}

              {/* Chronological Queue List */}
              {queue.length > 0 && (
                <div className="rounded-md bg-[var(--surface-1)] border border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)]">
                  {queue.map((meeting) => {
                    const dt = new Date(meeting.scheduledAt);
                    const isHost = meeting.hostId === user?.id;
                    return (
                      <button
                        key={meeting.id}
                        type="button"
                        onClick={() => handleJoin(meeting)}
                        className="w-full text-left p-4 hover:bg-[var(--surface-2)] transition-colors duration-[90ms] flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[12px] font-mono text-[var(--ink-muted)] tabular-nums">
                              {dt.toLocaleDateString([], { month: 'short', day: 'numeric' })} ·{' '}
                              {dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                            <span className="text-[12px] font-mono text-[var(--ink-muted)]">
                              · {meeting.scheduledDurationMins}m
                            </span>
                          </div>
                          <div className="text-[15px] font-medium text-[var(--ink-primary)] mt-1 truncate">
                            {meeting.title}
                          </div>
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          <Badge tone="neutral">{isHost ? 'Host' : 'Invited'}</Badge>
                          <span className="text-[13px] font-medium text-[var(--ink-primary)] inline-flex items-center gap-1">
                            Lobby <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </section>

        {/* Right 5 Columns: Privacy, Hardware & Recent Debrief Ledger */}
        <aside aria-labelledby="readiness-heading" className="lg:col-span-5 flex flex-col gap-5">
          <h2 id="readiness-heading" className="text-[13px] font-mono uppercase tracking-[0.05em] text-[var(--ink-muted)]">
            Device &amp; privacy posture
          </h2>

          <div className="rounded-md bg-[var(--surface-1)] border border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)] px-4">
            <div className="py-3.5 flex items-center justify-between gap-3">
              <div>
                <div className="text-[14px] font-medium text-[var(--ink-primary)]">Camera &amp; microphone</div>
                <div className="text-[12px] text-[var(--ink-muted)]">
                  Verified per-browser in pre-flight lobby
                </div>
              </div>
              <Badge tone={permBadge.tone}>{permBadge.label}</Badge>
            </div>

            <div className="py-3.5 flex items-center justify-between gap-3">
              <div>
                <div className="text-[14px] font-medium text-[var(--ink-primary)]">Focus telemetry default</div>
                <div className="text-[12px] text-[var(--ink-muted)]">On-device FaceMesh &amp; 90d score log</div>
              </div>
              <Badge tone={(user?.aiPreferences?.focusDetection ?? true) ? 'live' : 'neutral'}>
                {(user?.aiPreferences?.focusDetection ?? true) ? 'Opt-in default' : 'Disabled'}
              </Badge>
            </div>

            <div className="py-3.5 flex items-center justify-between gap-3">
              <div>
                <div className="text-[14px] font-medium text-[var(--ink-primary)]">Speech captions default</div>
                <div className="text-[12px] text-[var(--ink-muted)]">Analysis API Whisper + Gemini</div>
              </div>
              <Badge tone={(user?.aiPreferences?.transcription ?? true) ? 'live' : 'neutral'}>
                {(user?.aiPreferences?.transcription ?? true) ? 'Opt-in default' : 'Disabled'}
              </Badge>
            </div>

            <div className="py-3.5 flex items-center justify-between gap-3">
              <div>
                <div className="text-[14px] font-medium text-[var(--ink-primary)]">In-call shortcuts</div>
                <div className="text-[12px] text-[var(--ink-muted)]">Single keys M, V, C, W</div>
              </div>
              <Link
                to="/settings"
                className="text-[13px] font-medium text-[var(--ink-primary)] underline underline-offset-4 hover:text-[var(--ink-muted)]"
              >
                {shortcutsEnabled ? 'Enabled (edit)' : 'Off (edit)'}
              </Link>
            </div>
          </div>

          {recentEnded && (
            <div className="p-4 rounded-md bg-[var(--surface-1)] border border-[var(--border-hairline)] flex flex-col gap-2.5">
              <div className="text-[11px] font-mono uppercase tracking-[0.05em] text-[var(--ink-muted)]">
                Latest completed debrief
              </div>
              <div className="text-[15px] font-medium text-[var(--ink-primary)] truncate">
                {recentEnded.title}
              </div>
              <div className="flex items-center justify-between gap-3 pt-1">
                <span className="text-[12px] font-mono text-[var(--ink-muted)] tabular-nums">
                  {new Date(recentEnded.scheduledAt).toLocaleDateString()}
                </span>
                <Link
                  to={`/meeting/${recentEnded.id}/summary`}
                  className="text-[13px] font-medium text-[var(--ink-primary)] underline underline-offset-4 hover:text-[var(--ink-muted)]"
                >
                  Open debrief
                </Link>
              </div>
            </div>
          )}
        </aside>
      </div>

      <CreateMeetingModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSubmit={handleCreateMeeting}
      />

      <JoinCodeModal
        isOpen={isJoinCodeModalOpen}
        onClose={() => setIsJoinCodeModalOpen(false)}
      />
    </div>
  );
};

export default Dashboard;
