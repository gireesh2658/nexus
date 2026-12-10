import React, { useEffect, useState } from 'react';
import { Activity, Users, UserMinus, Video, Check, X } from 'lucide-react';
import { useMeetingStore } from '../../store/meetingStore';
import { useAuthStore } from '../../store/authStore';
import { socketService } from '../../services/socket';

interface HostDashboardProps {
  meetingId: string;
}

const HostDashboard: React.FC<HostDashboardProps> = ({ meetingId }) => {
  const { activeParticipants, waitingParticipants, roomScores, removeWaitingParticipant, updateScores } = useMeetingStore();
  const token = useAuthStore((state) => state.token);
  const [liveStats, setLiveStats] = useState({ roomAvg: 0, activeParticipants: 0 });
  const [sseStatus, setSseStatus] = useState<'connecting' | 'connected' | 'error'>('connecting');
  const [isMutedAll, setIsMutedAll] = useState(false);
  const [isLocked, setIsLocked] = useState(false);

  // Authenticated SSE stream using fetch + ReadableStream (supports Bearer token)
  useEffect(() => {
    if (!meetingId || !token) return;
    const controller = new AbortController();
    const baseUrl = import.meta.env.VITE_ANALYSIS_URL || '';
    const sseUrl = `${baseUrl}/api/analytics/meeting/${meetingId}/stream`;

    const connectStream = async () => {
      try {
        setSseStatus('connecting');
        const response = await fetch(sseUrl, {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        });
        if (!response.ok || !response.body) {
          setSseStatus('error');
          return;
        }
        setSseStatus('connected');
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split('\n\n');
          buffer = frames.pop() || '';
          for (const frame of frames) {
            const dataLine = frame.split('\n').find((l) => l.startsWith('data: '));
            if (dataLine) {
              try {
                const payload = JSON.parse(dataLine.slice(6)) as {
                  room_avg: number;
                  active_participants: number;
                  participants?: Array<{ participant_id: string; avg_score: number }>;
                };
                setLiveStats({
                  roomAvg: payload.room_avg || 0,
                  activeParticipants: payload.active_participants || 0,
                });
                if (Array.isArray(payload.participants)) {
                  const scoreMap: Record<string, number> = {};
                  payload.participants.forEach((p) => {
                    if (p.participant_id && typeof p.avg_score === 'number') {
                      scoreMap[p.participant_id] = Math.round(p.avg_score);
                    }
                  });
                  if (Object.keys(scoreMap).length > 0) {
                    updateScores(scoreMap);
                  }
                }
              } catch {
                // Ignore invalid JSON line
              }
            }
          }
        }
      } catch (err: unknown) {
        if ((err as { name?: string })?.name !== 'AbortError') {
          setSseStatus('error');
        }
      }
    };

    connectStream();
    return () => controller.abort();
  }, [meetingId, token, updateScores]);

  // Clean up participants marked as 'leaving' after 2 seconds
  useEffect(() => {
    const participantsList = Object.entries(activeParticipants);
    const leavingParticipants = participantsList.filter(([, p]) => (p as { leaving?: boolean }).leaving);

    if (leavingParticipants.length > 0) {
      const timer = setTimeout(() => {
        useMeetingStore.setState((state) => {
          const updated = { ...state.activeParticipants };
          leavingParticipants.forEach(([id]) => { delete updated[id]; });
          return { activeParticipants: updated };
        });
      }, 2000);
      return () => clearTimeout(timer);
    }
  }, [activeParticipants]);

  const sortedParticipants = Object.values(activeParticipants).sort((a, b) => {
    const timeA = a.joinedAt ? new Date(a.joinedAt).getTime() : 0;
    const timeB = b.joinedAt ? new Date(b.joinedAt).getTime() : 0;
    return timeA - timeB;
  });

  const waitingList = Object.values(waitingParticipants);

  const handleSpotlight = (targetUserId: string) => {
    socketService.getSocket()?.emit('host-spotlight', { meetingId, targetUserId });
  };

  const handleRemove = (targetUserId: string) => {
    socketService.getSocket()?.emit('host-remove', { meetingId, targetUserId });
  };

  const handleAdmit = (targetUserId: string) => {
    socketService.getSocket()?.emit('host-admit', { meetingId, targetUserId });
    removeWaitingParticipant(targetUserId);
  };

  const handleDeny = (targetUserId: string) => {
    socketService.getSocket()?.emit('host-deny', { meetingId, targetUserId });
    removeWaitingParticipant(targetUserId);
  };

  const toggleMuteAll = () => {
    const next = !isMutedAll;
    setIsMutedAll(next);
    socketService.getSocket()?.emit('host-mute-all', { meetingId, preventUnmute: next });
  };

  const toggleLock = () => {
    const next = !isLocked;
    setIsLocked(next);
    socketService.getSocket()?.emit('host-lock-meeting', { meetingId, isLocked: next });
  };

  const connectedCount = Object.keys(activeParticipants).filter(
    (k) => !(activeParticipants[k] as { leaving?: boolean }).leaving
  ).length;

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden">
      {/* Top Stats */}
      <div className="p-6 grid grid-cols-2 gap-4 border-b border-white/5">
        <div className="glass-panel p-4 rounded-xl flex flex-col items-center justify-center bg-black/20">
          <Activity className="w-6 h-6 text-nexus-primary mb-2" />
          <div className="text-2xl font-bold font-mono">{liveStats.roomAvg > 0 ? liveStats.roomAvg : '--'}%</div>
          <div className="text-xs text-nexus-muted mt-1 uppercase tracking-wider">Room Avg Focus</div>
        </div>

        <div className="glass-panel p-4 rounded-xl flex flex-col items-center justify-center bg-black/20 relative">
          {sseStatus === 'error' && <div className="absolute top-2 right-2 w-2 h-2 rounded-full bg-nexus-danger animate-pulse" title="Connection lost" />}
          {sseStatus === 'connecting' && <div className="absolute top-2 right-2 w-2 h-2 rounded-full bg-nexus-warning animate-pulse" title="Connecting..." />}
          {sseStatus === 'connected' && <div className="absolute top-2 right-2 w-2 h-2 rounded-full bg-nexus-success" title="Live" />}
          <Users className="w-6 h-6 text-nexus-accent mb-2" />
          <div className="text-2xl font-bold">{Math.max(1, connectedCount)}</div>
          <div className="text-xs text-nexus-muted mt-1 uppercase tracking-wider">Total Connected</div>
        </div>
      </div>

      {/* Host Controls */}
      <div className="px-6 py-4 border-b border-white/5">
        <h3 className="text-sm font-semibold text-nexus-muted uppercase tracking-wider mb-3">Host Controls</h3>
        <div className="flex gap-2">
          <button
            onClick={toggleMuteAll}
            className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors border ${
              isMutedAll
                ? 'bg-nexus-warning/20 text-nexus-warning border-nexus-warning/40'
                : 'bg-white/5 hover:bg-white/10 text-white border-white/10'
            }`}
          >
            {isMutedAll ? 'Unmute All' : 'Mute All'}
          </button>
          <button
            onClick={toggleLock}
            className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors border ${
              isLocked
                ? 'bg-nexus-danger text-white border-nexus-danger'
                : 'bg-nexus-danger/10 hover:bg-nexus-danger/20 text-nexus-danger border-nexus-danger/20'
            }`}
          >
            {isLocked ? 'Unlock Meeting' : 'Lock Meeting'}
          </button>
        </div>
      </div>

      {/* Waiting Room Queue */}
      {waitingList.length > 0 && (
        <div className="px-6 py-4 border-b border-white/5 bg-nexus-primary/5">
          <h3 className="text-xs font-semibold text-nexus-primary uppercase tracking-wider mb-2">
            Waiting Room ({waitingList.length})
          </h3>
          <div className="flex flex-col gap-2">
            {waitingList.map((w) => (
              <div key={w.userId} className="p-2.5 rounded-lg bg-white/5 border border-white/10 flex items-center justify-between">
                <div className="text-xs">
                  <div className="font-semibold text-white">{w.name}</div>
                  <div className="text-nexus-muted">@{w.username}</div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => handleAdmit(w.userId)}
                    className="p-1.5 rounded bg-nexus-success/20 text-nexus-success hover:bg-nexus-success/30 transition-colors"
                    title="Admit"
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleDeny(w.userId)}
                    className="p-1.5 rounded bg-nexus-danger/20 text-nexus-danger hover:bg-nexus-danger/30 transition-colors"
                    title="Deny"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Participant List */}
      <div className="p-6 flex-1 overflow-y-auto">
        <h3 className="text-sm font-semibold text-nexus-muted uppercase tracking-wider mb-4">Participants</h3>

        <div className="flex flex-col gap-3">
          {sortedParticipants.map((p) => {
            const score = roomScores[p.userId] ?? roomScores[p.username] ?? '--';
            const isLow = typeof score === 'number' && score < 40;
            const isLeaving = (p as { leaving?: boolean }).leaving;

            return (
              <div
                key={p.userId}
                className={`p-3 rounded-xl flex items-center justify-between border transition-all duration-[2000ms] ease-out 
                  ${isLeaving ? 'opacity-0 transform scale-95' : 'opacity-100 transform scale-100'} 
                  ${isLow ? 'bg-nexus-danger/10 border-nexus-danger/30' : 'bg-white/5 border-white/5'}`}
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-nexus-primary/20 flex items-center justify-center font-bold text-sm">
                    {p.name.charAt(0)}
                  </div>
                  <div className="text-sm">
                    <div className="font-medium">{p.name}</div>
                    <div className="text-xs text-nexus-muted opacity-70">@{p.username}</div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <div className={`font-mono font-bold text-sm mr-2 ${isLow ? 'text-nexus-danger' : 'text-nexus-success'}`}>
                    {score}%
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => handleSpotlight(p.userId)}
                      className="p-1.5 rounded bg-white/5 hover:bg-nexus-accent/20 hover:text-nexus-accent transition-colors"
                      title="Spotlight Video"
                    >
                      <Video className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleRemove(p.userId)}
                      className="p-1.5 rounded bg-white/5 hover:bg-nexus-danger/20 hover:text-nexus-danger transition-colors"
                      title="Remove Participant"
                    >
                      <UserMinus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}

          {sortedParticipants.length === 0 && (
            <div className="text-center text-sm text-nexus-muted py-8">
              Waiting for participants to join...
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default HostDashboard;
