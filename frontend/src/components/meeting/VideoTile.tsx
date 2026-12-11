import React, { useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useMeetingAI } from '../../hooks/useMeetingAI';
import { useMeetingStore } from '../../store/meetingStore';
import { useAuthStore } from '../../store/authStore';
import { useThemeStore } from '../../store/themeStore';
import { socketService } from '../../services/socket';
import { getAttentionBand } from '../../utils/telemetryBands';
import { MOTION_DURATIONS, MOTION_EASINGS, MOTION_SPRINGS } from '../../utils/motion';
import { IconMicOff } from '../icons/NexusIcons';
import { AlertCircle, Volume2 } from 'lucide-react';

interface VideoTileProps {
  stream?: MediaStream | null;
  name: string;
  userId: string;
  isLocal?: boolean;
  isMuted?: boolean;
  isSpeaking?: boolean;
  score?: number;
  isSpotlighted?: boolean;
  compact?: boolean;
}

const VideoTile: React.FC<VideoTileProps> = ({
  stream,
  name,
  userId,
  isLocal,
  isMuted,
  isSpeaking: remoteSpeaking = false,
  score,
  isSpotlighted,
  compact = false,
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [activeReactions, setActiveReactions] = React.useState<{ id: number; label: string }[]>([]);
  const token = useAuthStore((state) => state.token) || '';
  const user = useAuthStore((state) => state.user);
  const meetingId = useMeetingStore((state) => state.currentMeeting?.id);
  const actualStartTimeStr = useMeetingStore((state) => state.currentMeeting?.actualStartTime);
  const consentGiven = useMeetingStore((state) => state.consentGiven);
  const reduced = useThemeStore((s) => s.isMotionReduced());

  const focusPrefEnabled = user?.aiPreferences?.focusDetection ?? true;
  const emotionOptIn = (() => {
    try { return localStorage.getItem('nexus_emotion_opt_in') === 'true'; } catch { return false; }
  })();
  const gridFit = (() => {
    try {
      const saved = localStorage.getItem('nexus_appearance_prefs');
      return saved ? (JSON.parse(saved).gridFit as 'cover' | 'contain') || 'cover' : 'cover';
    } catch { return 'cover'; }
  })();

  const aiEnabled = Boolean(isLocal && consentGiven && focusPrefEnabled);

  const aiStats = useMeetingAI({
    stream: stream || null,
    enabled: aiEnabled,
    emotionOptIn,
    actualStartTime: actualStartTimeStr ? new Date(actualStartTimeStr) : null,
    meetingId,
    token,
    userId,
  });

  useEffect(() => {
    if (!isLocal) return;
    useMeetingStore.getState().setLocalTelemetry({
      focusScore: aiStats.focusScore,
      engagementScore: aiStats.engagementScore,
      isSpeaking: aiStats.isSpeaking,
      isLookingAway: aiStats.isLookingAway,
      volume: aiStats.volume,
      updatedAt: Date.now(),
    });
    if (aiEnabled) {
      useMeetingStore.getState().updateScores({ [userId]: aiStats.focusScore });
    }
  }, [isLocal, aiEnabled, userId, aiStats.focusScore, aiStats.engagementScore, aiStats.isSpeaking, aiStats.isLookingAway, aiStats.volume]);

  useEffect(() => {
    if (videoRef.current && stream && videoRef.current.srcObject !== stream) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  useEffect(() => {
    const socket = socketService.getSocket();
    if (!socket) return;

    const handleReaction = (data: { userId?: string; username?: string; emoji: string }) => {
      if (data.userId === userId || data.username === userId) {
        const id = Date.now() + Math.random();
        setActiveReactions((prev) => [...prev, { id, label: data.emoji }]);
        setTimeout(() => {
          setActiveReactions((prev) => prev.filter((r) => r.id !== id));
        }, 2600);
      }
    };

    socket.on('meeting-reaction', handleReaction);
    return () => {
      socket.off('meeting-reaction', handleReaction);
    };
  }, [userId]);

  const speakingNow = isLocal ? aiStats.isSpeaking : remoteSpeaking;
  const band = getAttentionBand(isLocal ? (aiEnabled ? aiStats.focusScore : undefined) : score);

  const borderClass = isSpotlighted
    ? 'spotlight-speaker-border'
    : speakingNow
      ? 'live-speaker-border'
      : 'border border-[var(--border-hairline)]';

  const bandMarkerColor =
    band.tone === 'success'
      ? 'var(--status-success)'
      : band.tone === 'warning'
        ? 'var(--status-warning)'
        : band.tone === 'danger'
          ? 'var(--status-danger)'
          : 'var(--ink-muted)';

  return (
    <motion.div
      layout={!reduced}
      layoutId={!reduced && isLocal && !compact ? 'lobby-local-preview' : undefined}
      transition={MOTION_SPRINGS.snappy}
      className={`relative rounded-md overflow-hidden bg-[var(--surface-1)] ${borderClass} aspect-video w-full h-full flex items-center justify-center group`}
    >
      {stream && stream.getVideoTracks().some((t) => t.enabled) ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted={isLocal}
          className={`w-full h-full ${gridFit === 'contain' ? 'object-contain' : 'object-cover'} ${isLocal ? 'scale-x-[-1]' : ''} ${aiEnabled && aiStats.isLookingAway ? 'grayscale opacity-75' : ''} transition-opacity duration-[240ms]`}
        />
      ) : (
        <div
          className={`${compact ? 'w-10 h-10 text-[16px]' : 'w-16 h-16 text-[24px]'} rounded-sm bg-[var(--surface-2)] border border-[var(--border-hairline)] flex items-center justify-center font-semibold text-[var(--ink-muted)]`}
        >
          {name.charAt(0).toUpperCase()}
        </div>
      )}

      {/* Local expression opt-in label (no emoji) */}
      {!compact && isLocal && aiEnabled && emotionOptIn && (
        <div className="absolute top-2.5 right-2.5 z-10 pointer-events-none">
          <div className="video-label text-[11px] font-mono capitalize">
            Expression · {aiStats.emotion}
          </div>
        </div>
      )}

      {/* Look Away notice (no rubbery bounce) */}
      <AnimatePresence>
        {!compact && aiEnabled && aiStats.isLookingAway && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0, transition: { duration: MOTION_DURATIONS.fast, ease: MOTION_EASINGS.decel } }}
            exit={{ opacity: 0, transition: { duration: MOTION_DURATIONS.exitFast, ease: MOTION_EASINGS.accel } }}
            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-[var(--surface-overlay)] border border-[var(--status-danger)] px-3.5 py-2 rounded-sm text-[var(--ink-primary)] text-[13px] font-medium flex items-center gap-2 z-20"
          >
            <AlertCircle className="w-4 h-4 text-[var(--status-danger)]" aria-hidden="true" />
            <span>Looking away (estimate)</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Active speech marker */}
      {!compact && speakingNow && (
        <div className="absolute top-2.5 left-2.5 px-2 py-1 rounded-sm bg-[var(--surface-overlay)] border border-[var(--accent-live)] text-[var(--ink-primary)] text-[11px] font-mono flex items-center gap-1.5 z-10">
          <Volume2 className="w-3.5 h-3.5 text-[var(--accent-live)]" aria-hidden="true" />
          <span>Speaking</span>
        </div>
      )}

      {/* Bottom identity + coarse attention band */}
      <div className="absolute bottom-2.5 left-2.5 right-2.5 flex justify-between items-center gap-2 z-10 pointer-events-none">
        <div className="video-label text-[12px] font-medium flex items-center gap-1.5 max-w-[65%] truncate">
          <span className="truncate">
            {name} {isLocal ? '(You)' : ''}
          </span>
          {isMuted && (
            <IconMicOff className="w-3.5 h-3.5 text-[var(--status-danger)] shrink-0" />
          )}
        </div>

        {!compact && (score !== undefined || aiEnabled) && (
          <div className="video-label text-[11px] font-mono flex items-center gap-1.5 shrink-0">
            <span
              className="w-1.5 h-1.5 rounded-xs shrink-0"
              style={{ backgroundColor: bandMarkerColor }}
              aria-hidden="true"
            />
            <span>{band.shortLabel}</span>
          </div>
        )}
      </div>

      {/* Text/Symbol Reactions (zero emojis) */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden z-30">
        <AnimatePresence>
          {activeReactions.map((reaction) => (
            <motion.div
              key={reaction.id}
              initial={reduced ? { opacity: 0 } : { opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: -36, transition: { duration: MOTION_DURATIONS.base, ease: MOTION_EASINGS.decel } }}
              exit={{ opacity: 0, transition: { duration: MOTION_DURATIONS.exitBase } }}
              className="absolute bottom-12 left-1/2 -translate-x-1/2 px-3 py-1 rounded-sm bg-[var(--surface-overlay)] border border-[var(--accent-live)] text-[12px] font-mono font-medium text-[var(--ink-primary)]"
            >
              {reaction.label}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </motion.div>
  );
};

export default VideoTile;
