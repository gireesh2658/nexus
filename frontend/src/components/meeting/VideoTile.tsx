import React, { useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useMeetingAI } from '../../hooks/useMeetingAI';
import { useMeetingStore } from '../../store/meetingStore';
import { useAuthStore } from '../../store/authStore';
import { socketService } from '../../services/socket';
import { Brain, Volume2, MicOff, AlertCircle } from 'lucide-react';

interface VideoTileProps {
  stream?: MediaStream | null;
  name: string;
  userId: string;
  isLocal?: boolean;
  isMuted?: boolean;
  isSpeaking?: boolean;
  score?: number;
  isSpotlighted?: boolean;
}

const VideoTile: React.FC<VideoTileProps> = ({
  stream,
  name,
  userId,
  isLocal,
  isMuted,
  isSpeaking: remoteSpeaking = false,
  score,
  isSpotlighted
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [activeReactions, setActiveReactions] = React.useState<{ id: number; emoji: string }[]>([]);
  const token = useAuthStore((state) => state.token) || '';
  const user = useAuthStore((state) => state.user);
  const meetingId = useMeetingStore((state) => state.currentMeeting?.id);
  const actualStartTimeStr = useMeetingStore((state) => state.currentMeeting?.actualStartTime);

  const consentGiven = useMeetingStore((state) => state.consentGiven);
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

  const aiEnabled = !!isLocal && consentGiven && focusPrefEnabled;

  const aiStats = useMeetingAI({
    stream: stream || null,
    enabled: aiEnabled,
    emotionOptIn,
    actualStartTime: actualStartTimeStr ? new Date(actualStartTimeStr) : null,
    meetingId,
    token,
    userId
  });

  // Publish local AI snapshot to store so TelemetryTracker streams authentic scores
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
    useMeetingStore.getState().updateScores({ [userId]: aiStats.focusScore });
  }, [isLocal, userId, aiStats.focusScore, aiStats.engagementScore, aiStats.isSpeaking, aiStats.isLookingAway, aiStats.volume]);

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
        setActiveReactions(prev => [...prev, { id, emoji: data.emoji }]);
        setTimeout(() => {
          setActiveReactions(prev => prev.filter(r => r.id !== id));
        }, 3000);
      }
    };

    socket.on('meeting-reaction', handleReaction);
    return () => {
      socket.off('meeting-reaction', handleReaction);
    };
  }, [userId]);

  const displayScore = isLocal ? aiStats.engagementScore : score;

  const getBorderTreatment = () => {
    if (isSpotlighted) return 'border-2 border-nexus-warning shadow-matte-lg';
    const speakingNow = isLocal ? aiStats.isSpeaking : remoteSpeaking;
    if (speakingNow) {
      return 'border-2 border-transparent presence-ring';
    }
    return 'border-2 border-[rgba(255,255,255,0.04)]';
  };

  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      className={`relative rounded-card overflow-hidden bg-black ${getBorderTreatment()} aspect-video flex items-center justify-center group`}
    >
      {stream && stream.getVideoTracks().some(t => t.enabled) ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted={isLocal}
          className={`w-full h-full ${gridFit === 'contain' ? 'object-contain' : 'object-cover'} ${isLocal ? 'scale-x-[-1]' : ''} ${aiStats.isLookingAway ? 'grayscale opacity-70' : ''} transition-all duration-500`}
        />
      ) : (
        <div className="w-20 h-20 rounded-full bg-nexus-surface border border-nexus-border flex items-center justify-center text-3xl font-medium font-display text-nexus-muted">
          {name.charAt(0).toUpperCase()}
        </div>
      )}

      {/* Local AI overlay (only visible for local user when enabled) */}
      {isLocal && aiEnabled && (
        <div className="absolute top-3 right-3 flex flex-col gap-2 z-10">
          <div className="px-2.5 py-1.5 rounded-lg video-label text-[10px] font-medium flex items-center gap-1.5 border border-transparent opacity-0 group-hover:opacity-100 transition-opacity text-white">
            <Brain className="w-3 h-3 text-nexus-primary" />
            <span>Focus: {aiStats.focusScore}%</span>
          </div>
          {emotionOptIn && (
            <div className="px-2.5 py-1.5 rounded-lg video-label text-[10px] font-medium flex items-center gap-1.5 border border-transparent opacity-0 group-hover:opacity-100 transition-opacity text-white capitalize">
              {aiStats.emotion === 'happy' ? '😊' : aiStats.emotion === 'neutral' ? '😐' : '🤔'}
              <span>{aiStats.emotion}</span>
            </div>
          )}
        </div>
      )}

      {/* Look Away Warning */}
      <AnimatePresence>
        {isLocal && aiStats.isLookingAway && (
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-nexus-danger video-label px-4 py-2 rounded-card text-white text-sm font-semibold flex items-center gap-2 shadow-matte-lg z-20"
          >
            <AlertCircle className="w-4 h-4" />
            Focus Lost
          </motion.div>
        )}
      </AnimatePresence>

      {/* Voice Activity indicator */}
      {isLocal && aiStats.isSpeaking && (
        <div className="absolute top-3 left-3 px-2 py-1.5 rounded-lg bg-nexus-primary text-white text-xs font-bold flex items-center gap-1.5 animate-pulse-soft z-10">
          <Volume2 className="w-3.5 h-3.5" />
        </div>
      )}

      {/* Overlay details */}
      <div className="absolute bottom-3 left-3 right-3 flex justify-between items-center z-10">
        <div className="video-label text-xs font-medium flex items-center gap-2 text-white">
          <span>{name} {isLocal && '(You)'}</span>
          {(isMuted || (isLocal && !aiStats.isSpeaking)) && (
            <MicOff className="w-3.5 h-3.5 text-nexus-danger" />
          )}
        </div>
        
        {displayScore !== undefined && (
          <div className="video-label text-xs font-mono font-medium flex items-center gap-1.5 text-white">
            <span className="text-[9px] text-white/50 uppercase tracking-wider">ENG</span>
            {displayScore}%
          </div>
        )}
      </div>

      {/* Floating Reactions */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden z-30">
        <AnimatePresence>
          {activeReactions.map(reaction => (
            <motion.div
              key={reaction.id}
              initial={{ opacity: 0, y: 50, scale: 0.5, x: '-50%' }}
              animate={{ opacity: 1, y: -100, scale: 2, x: '-50%' }}
              exit={{ opacity: 0 }}
              transition={{ duration: 1.5, ease: 'easeOut' }}
              className="absolute bottom-1/4 left-1/2 text-4xl"
            >
              {reaction.emoji}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

    </motion.div>
  );
};

export default VideoTile;
