import { useEffect, useState, useCallback, useId } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, Clock, Search, RefreshCw, XCircle } from 'lucide-react';
import { meetingService } from '../services/meetingService';
import type { Meeting } from '../types';
import toast from 'react-hot-toast';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { EmptyState, ErrorBanner, Skeleton } from '../components/ui/States';

type FilterType = 'all' | 'upcoming' | 'active' | 'history' | 'hosted' | 'invited';

const STATUS_TONE: Record<string, 'live' | 'success' | 'warning' | 'danger' | 'neutral'> = {
  active: 'live',
  scheduled: 'neutral',
  waiting: 'warning',
  ended: 'success',
  expired: 'warning',
  cancelled: 'danger',
};

const Meetings = () => {
  const [hostedMeetings, setHostedMeetings] = useState<Meeting[]>([]);
  const [invitedMeetings, setInvitedMeetings] = useState<Meeting[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [filter, setFilter] = useState<FilterType>('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [cancelTarget, setCancelTarget] = useState<Meeting | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);

  const searchInputId = useId();
  const limit = 20;
  const navigate = useNavigate();

  const fetchMeetings = useCallback(
    async (isManual = false, pageNum = page) => {
      if (isManual) setIsRefreshing(true);
      setLoadError(null);
      try {
        const data = await meetingService.getMyMeetings(undefined, pageNum, limit);
        setHostedMeetings(data.hosted || []);
        setInvitedMeetings(data.invited || []);
        const maxTotal = Math.max(data.total?.hosted || 0, data.total?.invited || 0);
        setHasMore(pageNum * limit < maxTotal);
        if (isManual) toast.success('Meetings updated');
      } catch {
        setLoadError('Failed to fetch meeting archive. Verify signaling connection.');
      } finally {
        setIsLoading(false);
        if (isManual) setIsRefreshing(false);
      }
    },
    [page]
  );

  useEffect(() => {
    const t = setTimeout(() => {
      void fetchMeetings(false, page);
    }, 0);
    return () => clearTimeout(t);
  }, [fetchMeetings, page]);

  const handleRespondInvite = async (meetingId: string, response: 'accepted' | 'declined') => {
    try {
      await meetingService.respondToInvite(meetingId, response);
      toast.success(response === 'accepted' ? 'Invitation accepted' : 'Invitation declined');
      void fetchMeetings(false, page);
    } catch {
      toast.error('Failed to update invitation status');
    }
  };

  const confirmCancelMeeting = async () => {
    if (!cancelTarget) return;
    setIsCancelling(true);
    try {
      await meetingService.cancelMeeting(cancelTarget.id);
      toast.success('Meeting cancelled');
      setCancelTarget(null);
      void fetchMeetings();
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { error?: string } } };
      toast.error(axiosErr.response?.data?.error || 'Failed to cancel meeting');
    } finally {
      setIsCancelling(false);
    }
  };

  const allMeetings = (() => {
    let list: (Meeting & { _isHost: boolean })[] = [
      ...hostedMeetings.map((m) => ({ ...m, _isHost: true })),
      ...invitedMeetings.map((m) => ({ ...m, _isHost: false })),
    ];

    const seen = new Set<string>();
    list = list.filter((m) => {
      if (seen.has(m.id)) return false;
      seen.add(m.id);
      return true;
    });

    if (filter === 'hosted') list = list.filter((m) => m._isHost);
    else if (filter === 'invited') list = list.filter((m) => !m._isHost);
    else if (filter === 'upcoming')
      list = list.filter((m) => m.status === 'scheduled' || m.status === 'waiting' || m.status === 'active');
    else if (filter === 'active') list = list.filter((m) => m.status === 'active');
    else if (filter === 'history')
      list = list.filter((m) => m.status === 'ended' || m.status === 'expired' || m.status === 'cancelled');

    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter((m) => m.title.toLowerCase().includes(q) || m.roomCode.toLowerCase().includes(q));
    }

    return list.sort((a, b) => new Date(b.scheduledAt).getTime() - new Date(a.scheduledAt).getTime());
  })();

  const renderActions = (meeting: Meeting & { _isHost: boolean }) => {
    const isLive = meeting.status === 'active';
    const isEnded = meeting.status === 'ended';
    const isScheduled = meeting.status === 'scheduled' || meeting.status === 'waiting';

    return (
      <div className="flex flex-wrap items-center justify-end gap-2">
        {isEnded && (
          <Button variant="secondary" onClick={() => navigate(`/meeting/${meeting.id}/summary`)}>
            View debrief
          </Button>
        )}

        {isLive && (
          <Button variant="primary" onClick={() => navigate(`/lobby/${meeting.roomCode}`)}>
            Join live
          </Button>
        )}

        {isScheduled && (
          <>
            {!meeting._isHost && meeting.myStatus === 'pending' && (
              <>
                <Button variant="secondary" onClick={() => void handleRespondInvite(meeting.id, 'accepted')}>
                  Accept
                </Button>
                <Button variant="ghost" onClick={() => void handleRespondInvite(meeting.id, 'declined')}>
                  Decline
                </Button>
              </>
            )}
            {!meeting._isHost && meeting.myStatus === 'declined' ? (
              <Badge tone="neutral">Declined</Badge>
            ) : (
              <Button variant="secondary" onClick={() => navigate(`/lobby/${meeting.roomCode}`)}>
                Enter lobby
              </Button>
            )}
            {meeting._isHost && (
              <button
                type="button"
                onClick={() => setCancelTarget(meeting)}
                aria-label={`Cancel ${meeting.title}`}
                title="Cancel meeting"
                className="min-w-[44px] min-h-[44px] rounded-sm border border-[var(--border-control)] bg-[var(--surface-1)] hover:bg-[var(--surface-2)] text-[var(--status-danger)] inline-flex items-center justify-center cursor-pointer"
              >
                <XCircle className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </>
        )}
      </div>
    );
  };

  return (
    <div className="w-full flex flex-col gap-6">
      <header className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4 pb-6 border-b border-[var(--border-hairline)]">
        <div>
          <p className="text-[12px] font-mono uppercase tracking-[0.05em] text-[var(--ink-muted)] mb-1">
            Session directory
          </p>
          <h1 className="text-[clamp(1.5rem,1.3vw+1rem,2rem)] font-semibold tracking-[-0.025em]">
            All meetings
          </h1>
        </div>
        <Button type="button" variant="secondary" onClick={() => void fetchMeetings(true)} disabled={isRefreshing}>
          <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>Refresh</span>
        </Button>
      </header>

      {loadError && (
        <ErrorBanner
          title="Could not load meetings"
          message={loadError}
          onRetry={() => void fetchMeetings(true)}
        />
      )}

      {/* Search & Filter Strip */}
      <div className="flex flex-col lg:flex-row gap-3">
        <div className="relative flex-1">
          <label htmlFor={searchInputId} className="sr-only">
            Search meetings by title or room code
          </label>
          <Search
            className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--ink-muted)] pointer-events-none"
            aria-hidden="true"
          />
          <input
            id={searchInputId}
            type="search"
            placeholder="Search by meeting title or room code..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full min-h-[44px] bg-[var(--surface-1)] border border-[var(--border-control)] rounded-sm pl-10 pr-4 text-[14px] text-[var(--ink-primary)] placeholder:text-[var(--ink-placeholder)]"
          />
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-1 lg:pb-0" role="tablist" aria-label="Filter meetings">
          {(['all', 'upcoming', 'active', 'history', 'hosted', 'invited'] as const).map((f) => (
            <button
              key={f}
              type="button"
              role="tab"
              aria-selected={filter === f}
              onClick={() => setFilter(f)}
              className={`min-h-[44px] px-3.5 rounded-sm text-[13px] font-medium whitespace-nowrap border transition-colors cursor-pointer ${
                filter === f
                  ? 'bg-[var(--cta-bg)] text-[var(--cta-ink)] border-transparent'
                  : 'bg-[var(--surface-1)] text-[var(--ink-primary)] border-[var(--border-control)] hover:bg-[var(--surface-2)]'
              }`}
            >
              {f.charAt(0).toUpperCase() + f.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {/* Results */}
      {isLoading ? (
        <div className="flex flex-col gap-3">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-20 w-full" />
          ))}
        </div>
      ) : allMeetings.length === 0 ? (
        <EmptyState
          title="No matching meetings"
          description={search ? 'Clear the search filter or check another category tab.' : 'Nothing scheduled under this filter.'}
          actionLabel={search ? 'Clear search' : undefined}
          onAction={search ? () => setSearch('') : undefined}
        />
      ) : (
        <>
          {/* Mobile Cards (< md) */}
          <div className="grid grid-cols-1 gap-3 md:hidden">
            {allMeetings.map((meeting) => {
              const dt = new Date(meeting.scheduledAt);
              return (
                <div
                  key={meeting.id}
                  className="p-4 rounded-md bg-[var(--surface-1)] border border-[var(--border-hairline)] flex flex-col gap-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="text-[15px] font-semibold text-[var(--ink-primary)] truncate">
                        {meeting.title}
                      </h2>
                      <p className="text-[12px] font-mono text-[var(--ink-muted)] mt-0.5">
                        #{meeting.roomCode} · {meeting._isHost ? 'Host' : 'Invited'}
                      </p>
                    </div>
                    <Badge tone={STATUS_TONE[meeting.status] || 'neutral'}>
                      {meeting.status}
                    </Badge>
                  </div>

                  <div className="text-[12px] font-mono text-[var(--ink-muted)] tabular-nums flex items-center gap-3">
                    <span>{dt.toLocaleDateString([], { month: 'short', day: 'numeric' })}</span>
                    <span>{dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    <span>{meeting.scheduledDurationMins || 60}m</span>
                  </div>

                  <div className="pt-2 border-t border-[var(--border-hairline)]">{renderActions(meeting)}</div>
                </div>
              );
            })}
          </div>

          {/* Desktop Ledger Table (md+) */}
          <div className="hidden md:block rounded-md bg-[var(--surface-1)] border border-[var(--border-hairline)] overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-hairline)] text-[11px] font-mono uppercase tracking-[0.05em] text-[var(--ink-muted)]">
                  <th className="px-5 py-3.5">Session</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5">Date &amp; time</th>
                  <th className="px-5 py-3.5">Duration</th>
                  <th className="px-5 py-3.5">Role</th>
                  <th className="px-5 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {allMeetings.map((meeting) => {
                  const date = new Date(meeting.scheduledAt);
                  return (
                    <tr key={meeting.id} className="hover:bg-[var(--surface-2)] transition-colors">
                      <td className="px-5 py-4">
                        <div className="font-medium text-[14px] text-[var(--ink-primary)]">{meeting.title}</div>
                        <div className="text-[12px] font-mono text-[var(--ink-muted)] mt-0.5">
                          #{meeting.roomCode}
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <Badge tone={STATUS_TONE[meeting.status] || 'neutral'}>
                          {meeting.status}
                        </Badge>
                      </td>
                      <td className="px-5 py-4 text-[13px] font-mono text-[var(--ink-muted)] tabular-nums">
                        <span className="inline-flex items-center gap-1.5 mr-3">
                          <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                          {date.toLocaleDateString([], { month: 'short', day: 'numeric' })}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                          {date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-[13px] font-mono text-[var(--ink-muted)] tabular-nums">
                        {meeting.scheduledDurationMins || 60}m
                      </td>
                      <td className="px-5 py-4">
                        <Badge tone="neutral">{meeting._isHost ? 'Host' : 'Invited'}</Badge>
                      </td>
                      <td className="px-5 py-4 text-right">{renderActions(meeting)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {(page > 1 || hasMore) && (
        <div className="flex items-center justify-end gap-3">
          <Button variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
            Previous
          </Button>
          <span className="text-[12px] font-mono text-[var(--ink-muted)] tabular-nums">Page {page}</span>
          <Button variant="secondary" disabled={!hasMore} onClick={() => setPage((p) => p + 1)}>
            Next
          </Button>
        </div>
      )}

      {/* Accessible Cancel Meeting Dialog */}
      <Modal
        isOpen={Boolean(cancelTarget)}
        onClose={() => !isCancelling && setCancelTarget(null)}
        title="Cancel scheduled meeting?"
      >
        <p className="text-[14px] text-[var(--ink-muted)] mb-6 leading-relaxed">
          Cancel <strong className="text-[var(--ink-primary)]">{cancelTarget?.title}</strong> (#{cancelTarget?.roomCode})? Invited attendees will no longer be able to launch the room.
        </p>
        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={() => setCancelTarget(null)} disabled={isCancelling}>
            Keep meeting
          </Button>
          <Button variant="danger" isLoading={isCancelling} onClick={() => void confirmCancelMeeting()}>
            Cancel meeting
          </Button>
        </div>
      </Modal>
    </div>
  );
};

export default Meetings;
