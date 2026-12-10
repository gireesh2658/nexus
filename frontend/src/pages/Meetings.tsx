import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Video, Calendar, Clock, Search, Filter, RefreshCw, XCircle } from 'lucide-react';
import { meetingService } from '../services/meetingService';
import type { Meeting } from '../types';
import toast from 'react-hot-toast';
import { Button } from '../components/ui/Button';

type FilterType = 'all' | 'upcoming' | 'active' | 'history' | 'hosted' | 'invited';

const Meetings = () => {
  const [hostedMeetings, setHostedMeetings] = useState<Meeting[]>([]);
  const [invitedMeetings, setInvitedMeetings] = useState<Meeting[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [filter, setFilter] = useState<FilterType>('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const limit = 20;
  const navigate = useNavigate();

  const fetchMeetings = useCallback(async (isManual = false, pageNum = page) => {
    if (isManual) setIsRefreshing(true);
    try {
      const data = await meetingService.getMyMeetings(undefined, pageNum, limit);
      setHostedMeetings(data.hosted || []);
      setInvitedMeetings(data.invited || []);
      const maxTotal = Math.max(data.total?.hosted || 0, data.total?.invited || 0);
      setHasMore(pageNum * limit < maxTotal);
      if (isManual) toast.success('Meetings updated');
    } catch {
      toast.error('Failed to load meetings');
    } finally {
      setIsLoading(false);
      if (isManual) setIsRefreshing(false);
    }
  }, [page]);

  useEffect(() => {
    const t = setTimeout(() => { void fetchMeetings(false, page); }, 0);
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

  const handleCancelMeeting = async (meetingId: string) => {
    if (!window.confirm('Are you sure you want to cancel this meeting?')) return;
    try {
      await meetingService.cancelMeeting(meetingId);
      toast.success('Meeting cancelled successfully');
      void fetchMeetings();
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { error?: string } } };
      toast.error(axiosErr.response?.data?.error || 'Failed to cancel meeting');
    }
  };

  const allMeetings = (() => {
    let list: (Meeting & { _isHost: boolean })[] = [];
    list = list.concat(hostedMeetings.map(m => ({ ...m, _isHost: true })));
    list = list.concat(invitedMeetings.map(m => ({ ...m, _isHost: false })));

    // De-duplicate if same meeting appears in both
    const seen = new Set<string>();
    list = list.filter(m => {
      if (seen.has(m.id)) return false;
      seen.add(m.id);
      return true;
    });

    if (filter === 'hosted') {
      list = list.filter(m => m._isHost);
    } else if (filter === 'invited') {
      list = list.filter(m => !m._isHost);
    } else if (filter === 'upcoming') {
      list = list.filter(m => (m.status === 'scheduled' || m.status === 'waiting' || m.status === 'active'));
    } else if (filter === 'active') {
      list = list.filter(m => m.status === 'active');
    } else if (filter === 'history') {
      list = list.filter(m => (m.status === 'ended' || m.status === 'expired' || m.status === 'cancelled'));
    }

    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(m => m.title.toLowerCase().includes(q) || m.roomCode.toLowerCase().includes(q));
    }

    return list.sort((a, b) => new Date(b.scheduledAt).getTime() - new Date(a.scheduledAt).getTime());
  })();

  const statusBadge = (status: string) => {
    const styles: Record<string, string> = {
      active: 'bg-nexus-success/20 text-nexus-success border-nexus-success/30',
      scheduled: 'bg-nexus-primary/20 text-nexus-primary border-nexus-primary/30',
      waiting: 'bg-nexus-cyan/20 text-nexus-cyan border-nexus-cyan/30',
      ended: 'bg-white/10 text-nexus-muted border-white/10',
      expired: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
      cancelled: 'bg-nexus-danger/20 text-nexus-danger border-nexus-danger/30',
    };
    return styles[status] || styles.scheduled;
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="w-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">All Meetings</h1>
          <p className="text-nexus-muted mt-1">View and manage all your scheduled, active, and past meetings.</p>
        </div>
        <button
          onClick={() => fetchMeetings(true)}
          disabled={isRefreshing}
          className="flex items-center gap-2 px-3 py-1.5 text-xs text-nexus-muted hover:text-white bg-white/5 hover:bg-white/10 rounded-lg border border-white/5 transition-all"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-nexus-muted" />
          <input
            type="text"
            placeholder="Search by title or room code..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-black/40 border border-nexus-border rounded-xl pl-11 pr-4 py-3 text-white focus:outline-none focus:border-nexus-primary focus:ring-1 focus:ring-nexus-primary transition-all text-sm"
          />
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1 sm:pb-0">
          {(['all', 'upcoming', 'active', 'history', 'hosted'] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium transition-all whitespace-nowrap border ${
                filter === f
                  ? 'bg-nexus-primary/20 text-nexus-primary border-nexus-primary/30 font-semibold'
                  : 'bg-white/5 text-nexus-muted border-white/5 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Filter className="w-3 h-3 inline mr-1.5 opacity-70" />
              {f.charAt(0).toUpperCase() + f.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {/* Meeting Table */}
      <div className="glass-panel rounded-2xl overflow-hidden border border-white/5">
        {isLoading ? (
          <div className="p-8 space-y-4">
            {[1, 2, 3, 4].map(i => <div key={i} className="h-16 bg-white/5 rounded-xl animate-pulse" />)}
          </div>
        ) : allMeetings.length === 0 ? (
          <div className="p-12 flex flex-col items-center text-center">
            <Video className="w-12 h-12 text-nexus-muted/50 mb-4" />
            <h3 className="text-lg font-bold mb-1">No meetings found</h3>
            <p className="text-nexus-muted text-sm">{search ? 'Try a different search term.' : 'You have no meetings in this view.'}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-white/5">
                  <th className="px-6 py-4 text-xs font-semibold text-nexus-muted uppercase tracking-wider">Title</th>
                  <th className="px-6 py-4 text-xs font-semibold text-nexus-muted uppercase tracking-wider">Status</th>
                  <th className="px-6 py-4 text-xs font-semibold text-nexus-muted uppercase tracking-wider hidden md:table-cell">Date & Time</th>
                  <th className="px-6 py-4 text-xs font-semibold text-nexus-muted uppercase tracking-wider hidden lg:table-cell">Duration</th>
                  <th className="px-6 py-4 text-xs font-semibold text-nexus-muted uppercase tracking-wider">Role</th>
                  <th className="px-6 py-4 text-xs font-semibold text-nexus-muted uppercase tracking-wider text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {allMeetings.map((meeting) => {
                  const date = new Date(meeting.scheduledAt);
                  const isLive = meeting.status === 'active';
                  const isEnded = meeting.status === 'ended';
                  const isExpired = meeting.status === 'expired';
                  const isCancelled = meeting.status === 'cancelled';
                  const isScheduled = meeting.status === 'scheduled' || meeting.status === 'waiting';

                  return (
                    <tr key={meeting.id} className="border-b border-white/5 hover:bg-white/[0.02] transition-colors">
                      <td className="px-6 py-4">
                        <div className="font-semibold text-white">{meeting.title}</div>
                        <div className="text-xs text-nexus-muted mt-0.5">#{meeting.roomCode}</div>
                      </td>
                      <td className="px-6 py-4">
                        <span className={`px-2.5 py-1 rounded-lg text-xs font-bold border inline-flex items-center gap-1.5 ${statusBadge(meeting.status)}`}>
                          {isLive && <span className="w-1.5 h-1.5 rounded-full bg-nexus-success animate-pulse" />}
                          {meeting.status.toUpperCase()}
                        </span>
                      </td>
                      <td className="px-6 py-4 hidden md:table-cell">
                        <div className="text-sm flex items-center gap-1.5 text-nexus-muted">
                          <Calendar className="w-3.5 h-3.5" />
                          {date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                          <Clock className="w-3.5 h-3.5 ml-2" />
                          {date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </div>
                      </td>
                      <td className="px-6 py-4 hidden lg:table-cell">
                        <div className="flex items-center gap-1.5 text-sm text-nexus-muted">
                          <Clock className="w-3.5 h-3.5" />
                          {meeting.scheduledDurationMins || 60}m
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className={`text-xs font-medium px-2 py-1 rounded-md ${meeting._isHost ? 'bg-nexus-primary/10 text-nexus-primary' : 'bg-nexus-accent/10 text-nexus-accent'}`}>
                          {meeting._isHost ? 'Host' : 'Invited'}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          {isEnded && (
                            <Button
                              variant="secondary"
                              onClick={() => navigate(`/meeting/${meeting.id}/summary`)}
                              className="text-xs py-1.5 px-3 bg-white/5 hover:bg-white/10 text-white"
                            >
                              View Debrief
                            </Button>
                          )}

                          {isExpired && (
                            <span className="text-xs text-nexus-muted/60 italic px-2 py-1 bg-white/5 rounded-md">
                              Expired
                            </span>
                          )}

                          {isCancelled && (
                            <span className="text-xs text-nexus-danger/60 italic px-2 py-1 bg-nexus-danger/10 rounded-md">
                              Cancelled
                            </span>
                          )}

                          {isLive && (
                            <Button
                              variant="primary"
                              onClick={() => navigate(`/lobby/${meeting.roomCode}`)}
                              className="text-xs py-1.5 px-3.5 bg-nexus-success text-black hover:bg-green-400 font-semibold shadow-sm"
                            >
                              Join Now
                            </Button>
                          )}

                          {isScheduled && (
                            <>
                              {!meeting._isHost && meeting.myStatus === 'pending' && (
                                <>
                                  <Button
                                    variant="secondary"
                                    onClick={() => handleRespondInvite(meeting.id, 'accepted')}
                                    className="text-xs py-1 px-2.5 bg-nexus-success/15 text-nexus-success hover:bg-nexus-success/25"
                                  >
                                    Accept
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    onClick={() => handleRespondInvite(meeting.id, 'declined')}
                                    className="text-xs py-1 px-2.5 bg-nexus-danger/10 text-nexus-danger hover:bg-nexus-danger/20"
                                  >
                                    Decline
                                  </Button>
                                </>
                              )}
                              {(!meeting._isHost && meeting.myStatus === 'declined') ? (
                                <span className="text-xs text-nexus-muted italic px-2 py-1">Declined</span>
                              ) : (
                                <Button
                                  variant="ghost"
                                  onClick={() => navigate(`/lobby/${meeting.roomCode}`)}
                                  className="text-xs py-1.5 px-3 bg-white/5 hover:bg-white/10 text-white"
                                >
                                  Enter Lobby
                                </Button>
                              )}
                              {meeting._isHost && (
                                <button
                                  onClick={() => handleCancelMeeting(meeting.id)}
                                  className="p-1.5 text-nexus-muted hover:text-nexus-danger hover:bg-nexus-danger/10 rounded-lg transition-colors"
                                  title="Cancel Meeting"
                                >
                                  <XCircle className="w-4 h-4" />
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Pagination Controls */}
      {(page > 1 || hasMore) && (
        <div className="flex items-center justify-end gap-3 mt-4">
          <Button
            variant="secondary"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="text-xs py-1.5 px-3"
          >
            Previous
          </Button>
          <span className="text-xs text-nexus-muted font-mono">Page {page}</span>
          <Button
            variant="secondary"
            disabled={!hasMore}
            onClick={() => setPage((p) => p + 1)}
            className="text-xs py-1.5 px-3"
          >
            Next
          </Button>
        </div>
      )}
    </motion.div>
  );
};

export default Meetings;
