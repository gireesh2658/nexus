import React, { useEffect, useState } from 'react';
import { Users, UserMinus, Video, Check, X } from 'lucide-react';
import { useMeetingStore } from '../../store/meetingStore';
import { useAuthStore } from '../../store/authStore';
import { socketService } from '../../services/socket';
import { getAttentionBand } from '../../utils/telemetryBands';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';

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

    void connectStream();
    return () => controller.abort();
  }, [meetingId, token, updateScores]);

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

  const roomBand = getAttentionBand(liveStats.roomAvg > 0 ? liveStats.roomAvg : undefined);

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden">
      {/* Aggregate Room Estimate Band (coarse trend only; no precision %) */}
      <div className="p-4 grid grid-cols-2 gap-3 border-b border-[var(--border-hairline)]">
        <div className="p-3 rounded-sm bg-[var(--surface-2)] border border-[var(--border-hairline)] flex flex-col gap-1.5">
          <span className="text-[11px] font-mono uppercase tracking-[0.04em] text-[var(--ink-muted)]">
            Room trend (est.)
          </span>
          <Badge tone={roomBand.tone}>{roomBand.shortLabel}</Badge>
        </div>

        <div className="p-3 rounded-sm bg-[var(--surface-2)] border border-[var(--border-hairline)] flex flex-col gap-1">
          <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-[0.04em] text-[var(--ink-muted)]">
            <span>Connected</span>
            <span
              className="w-2 h-2 rounded-xs"
              style={{
                backgroundColor:
                  sseStatus === 'connected'
                    ? 'var(--status-success)'
                    : sseStatus === 'error'
                      ? 'var(--status-danger)'
                      : 'var(--status-warning)',
              }}
              title={`Telemetry stream: ${sseStatus}`}
            />
          </div>
          <div className="flex items-center gap-2 text-[18px] font-semibold font-mono tabular-nums text-[var(--ink-primary)]">
            <Users className="w-4 h-4 text-[var(--ink-muted)]" aria-hidden="true" />
            <span>{Math.max(1, connectedCount)}</span>
          </div>
        </div>
      </div>

      {/* Host Moderation Controls */}
      <div className="px-4 py-3.5 border-b border-[var(--border-hairline)]">
        <h3 className="text-[11px] font-mono text-[var(--ink-muted)] uppercase tracking-[0.05em] mb-2.5">
          Host moderation
        </h3>
        <div className="grid grid-cols-2 gap-2">
          <Button
            type="button"
            variant={isMutedAll ? 'danger' : 'secondary'}
            onClick={toggleMuteAll}
          >
            {isMutedAll ? 'Allow unmute' : 'Mute all'}
          </Button>
          <Button
            type="button"
            variant={isLocked ? 'danger' : 'secondary'}
            onClick={toggleLock}
          >
            {isLocked ? 'Unlock room' : 'Lock room'}
          </Button>
        </div>
      </div>

      {/* Waiting Room Queue */}
      {waitingList.length > 0 && (
        <div className="px-4 py-3.5 border-b border-[var(--border-hairline)] bg-[var(--surface-2)]">
          <h3 className="text-[11px] font-mono text-[var(--ink-primary)] uppercase tracking-[0.05em] mb-2">
            Waiting room ({waitingList.length})
          </h3>
          <div className="flex flex-col gap-2">
            {waitingList.map((w) => (
              <div
                key={w.userId}
                className="p-2.5 rounded-sm bg-[var(--surface-1)] border border-[var(--border-control)] flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-[13px] font-medium text-[var(--ink-primary)] truncate">{w.name}</div>
                  <div className="text-[11px] font-mono text-[var(--ink-muted)] truncate">@{w.username}</div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleAdmit(w.userId)}
                    className="min-w-[44px] min-h-[44px] rounded-sm border border-[var(--border-control)] bg-[var(--surface-2)] hover:bg-[var(--surface-3)] text-[var(--ink-primary)] inline-flex items-center justify-center"
                    title={`Admit ${w.name}`}
                    aria-label={`Admit ${w.name}`}
                  >
                    <Check className="w-4 h-4 text-[var(--status-success)]" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeny(w.userId)}
                    className="min-w-[44px] min-h-[44px] rounded-sm border border-[var(--border-control)] bg-[var(--surface-2)] hover:bg-[var(--surface-3)] text-[var(--ink-primary)] inline-flex items-center justify-center"
                    title={`Deny ${w.name}`}
                    aria-label={`Deny ${w.name}`}
                  >
                    <X className="w-4 h-4 text-[var(--status-danger)]" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Participant List (Non-ranking qualitative estimate bands only) */}
      <div className="p-4 flex-1 overflow-y-auto">
        <h3 className="text-[11px] font-mono text-[var(--ink-muted)] uppercase tracking-[0.05em] mb-3">
          Participants (estimate bands)
        </h3>

        <div className="flex flex-col gap-2.5">
          {sortedParticipants.map((p) => {
            const rawScore = roomScores[p.userId] ?? roomScores[p.username];
            const pBand = getAttentionBand(rawScore);
            const isLeaving = (p as { leaving?: boolean }).leaving;

            return (
              <div
                key={p.userId}
                className={`p-3 rounded-sm flex items-center justify-between gap-2 border border-[var(--border-hairline)] bg-[var(--surface-2)] transition-opacity duration-[240ms] ${
                  isLeaving ? 'opacity-40' : 'opacity-100'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-xs bg-[var(--surface-3)] border border-[var(--border-hairline)] flex items-center justify-center font-semibold text-[13px] shrink-0">
                    {p.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="text-[13px] font-medium text-[var(--ink-primary)] truncate">{p.name}</div>
                    <Badge tone={pBand.tone} className="mt-1">
                      {pBand.shortLabel}
                    </Badge>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleSpotlight(p.userId)}
                    className="min-w-[44px] min-h-[44px] rounded-sm hover:bg-[var(--surface-3)] text-[var(--ink-primary)] inline-flex items-center justify-center transition-colors"
                    title="Spotlight video"
                    aria-label={`Spotlight ${p.name}`}
                  >
                    <Video className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemove(p.userId)}
                    className="min-w-[44px] min-h-[44px] rounded-sm hover:bg-[var(--surface-3)] text-[var(--status-danger)] inline-flex items-center justify-center transition-colors"
                    title="Remove participant"
                    aria-label={`Remove ${p.name}`}
                  >
                    <UserMinus className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}

          {sortedParticipants.length === 0 && (
            <p className="text-center text-[13px] text-[var(--ink-muted)] py-8">
              Waiting for additional participants...
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

export default HostDashboard;
