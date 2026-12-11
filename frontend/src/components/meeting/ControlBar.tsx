import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useLocalParticipant, useRoomContext } from '@livekit/components-react';
import { useMeetingStore } from '../../store/meetingStore';
import { useAuthStore } from '../../store/authStore';
import { useThemeStore } from '../../store/themeStore';
import { socketService } from '../../services/socket';
import api from '../../services/api';
import toast from 'react-hot-toast';
import {
  IconMic,
  IconMicOff,
  IconCamera,
  IconCameraOff,
  IconScreenShare,
  IconChat,
  IconWhiteboard,
  IconCaptions,
  IconAttention,
  IconMore,
  IconLeave,
  IconEndCall,
} from '../icons/NexusIcons';
import { Button } from '../ui/Button';
import { Switch } from '../ui/Switch';
import { Modal } from '../ui/Modal';

const SIGNALS = [
  { code: '+1', label: 'Agree' },
  { code: 'ACK', label: 'Ack' },
  { code: 'HAND', label: 'Hand' },
  { code: 'CLAP', label: 'Clap' },
];

interface ControlBarProps {
  isHost?: boolean;
}

const ControlBar: React.FC<ControlBarProps> = ({ isHost: propIsHost }) => {
  const navigate = useNavigate();
  const { id: meetingId } = useParams<{ id: string }>();
  const { localParticipant, isMicrophoneEnabled, isCameraEnabled, isScreenShareEnabled } = useLocalParticipant();
  const room = useRoomContext();
  const { activePanel, setActivePanel } = useMeetingStore();
  const user = useAuthStore((state) => state.user);
  const currentMeeting = useMeetingStore((state) => state.currentMeeting);
  const { shortcutsEnabled, setShortcutsEnabled } = useThemeStore();

  const [showMoreSheet, setShowMoreSheet] = useState(false);
  const [showEndConfirm, setShowEndConfirm] = useState(false);
  const [isEnding, setIsEnding] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);

  const isHost =
    propIsHost !== undefined
      ? propIsHost
      : currentMeeting?.hostId === user?.id || user?.role === 'host';

  const handleLeave = async () => {
    if (isLeaving) return;
    setIsLeaving(true);
    try {
      const targetId = currentMeeting?.id || meetingId;
      if (localParticipant) {
        try {
          await localParticipant.setMicrophoneEnabled(false);
          await localParticipant.setCameraEnabled(false);
          await localParticipant.setScreenShareEnabled(false);
        } catch {
          // Non-fatal track cleanup warning
        }
      }
      socketService.getSocket()?.emit('leave-room', { meetingId: targetId });
      useMeetingStore.getState().setActivePanel('none');
      useMeetingStore.getState().setConsentGiven(false);
      if (room) await room.disconnect(true);
      toast.success('Left meeting');
      navigate('/dashboard');
    } catch {
      navigate('/dashboard');
    } finally {
      setIsLeaving(false);
    }
  };

  const handleEndForAll = async () => {
    if (isEnding) return;
    setIsEnding(true);
    try {
      const targetId = currentMeeting?.id || meetingId;
      const res = await api.post(`/meetings/${targetId}/end`);
      toast.success('Meeting ended. Generating debrief...');

      if (localParticipant) {
        try {
          await localParticipant.setMicrophoneEnabled(false);
          await localParticipant.setCameraEnabled(false);
          await localParticipant.setScreenShareEnabled(false);
        } catch {
          // Non-fatal cleanup
        }
      }
      if (room) await room.disconnect(true);
      const finalId = res.data?.meetingId || targetId;
      setShowEndConfirm(false);
      navigate(`/meeting/${finalId}/summary`);
    } catch (err: unknown) {
      setIsEnding(false);
      const axiosErr = err as { response?: { data?: { error?: string } }; message?: string };
      toast.error(axiosErr.response?.data?.error || axiosErr.message || 'Failed to end meeting');
    }
  };

  const toggleMic = async () => {
    await localParticipant.setMicrophoneEnabled(!isMicrophoneEnabled);
  };

  const toggleCamera = async () => {
    await localParticipant.setCameraEnabled(!isCameraEnabled);
  };

  const toggleScreenShare = async () => {
    await localParticipant.setScreenShareEnabled(!isScreenShareEnabled);
  };

  const sendSignal = (code: string) => {
    socketService.getSocket()?.emit('meeting-reaction', { meetingId, emoji: code });
    setShowMoreSheet(false);
  };

  const dockBtnClass = (active: boolean, danger = false) =>
    `min-w-[44px] min-h-[44px] px-2.5 rounded-sm border flex items-center justify-center gap-1.5 text-[13px] font-medium transition-[background-color,border-color,color,transform] duration-[90ms] active:scale-[0.98] ${
      danger
        ? 'bg-[var(--status-danger)] text-[var(--status-danger-ink)] border-transparent'
        : active
          ? 'bg-[var(--cta-bg)] text-[var(--cta-ink)] border-transparent'
          : 'bg-[var(--surface-2)] text-[var(--ink-primary)] border-[var(--border-control)] hover:bg-[var(--surface-3)]'
    }`;

  return (
    <>
      {/* Fixed Bottom Machined Dock */}
      <div
        role="toolbar"
        aria-label="Meeting controls"
        className="w-full h-[72px] shrink-0 border-t border-[var(--border-hairline)] bg-[var(--surface-1)] px-3 sm:px-6 flex items-center justify-between gap-2 z-40"
      >
        {/* Left: Core AV Controls (always visible on 360px+) */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleMic}
            aria-label={isMicrophoneEnabled ? 'Mute microphone' : 'Unmute microphone'}
            aria-pressed={!isMicrophoneEnabled}
            className={dockBtnClass(!isMicrophoneEnabled, !isMicrophoneEnabled)}
            title={isMicrophoneEnabled ? 'Mute (M)' : 'Unmute (M)'}
          >
            {!isMicrophoneEnabled ? <IconMicOff className="w-5 h-5" /> : <IconMic className="w-5 h-5" />}
            <span className="hidden lg:inline">{isMicrophoneEnabled ? 'Mute' : 'Muted'}</span>
          </button>

          <button
            type="button"
            onClick={toggleCamera}
            aria-label={isCameraEnabled ? 'Turn off camera' : 'Turn on camera'}
            aria-pressed={!isCameraEnabled}
            className={dockBtnClass(!isCameraEnabled, !isCameraEnabled)}
            title={isCameraEnabled ? 'Camera off (V)' : 'Camera on (V)'}
          >
            {!isCameraEnabled ? <IconCameraOff className="w-5 h-5" /> : <IconCamera className="w-5 h-5" />}
            <span className="hidden lg:inline">{isCameraEnabled ? 'Video' : 'Cam off'}</span>
          </button>
        </div>

        {/* Center: Desktop Secondary Controls (collapsed cleanly on <768px) */}
        <div className="hidden md:flex items-center gap-2">
          <button
            type="button"
            onClick={toggleScreenShare}
            aria-label="Toggle screen share"
            aria-pressed={isScreenShareEnabled}
            className={dockBtnClass(isScreenShareEnabled)}
          >
            <IconScreenShare className="w-5 h-5" />
            <span className="hidden xl:inline">Share</span>
          </button>

          <button
            type="button"
            onClick={() => setActivePanel(activePanel === 'chat' ? 'none' : 'chat')}
            aria-label="Toggle chat drawer"
            aria-pressed={activePanel === 'chat'}
            className={dockBtnClass(activePanel === 'chat')}
          >
            <IconChat className="w-5 h-5" />
            <span className="hidden xl:inline">Chat</span>
          </button>

          <button
            type="button"
            data-testid="whiteboard-toggle-btn"
            onClick={() => setActivePanel(activePanel === 'whiteboard' ? 'none' : 'whiteboard')}
            aria-label="Toggle whiteboard stage"
            aria-pressed={activePanel === 'whiteboard'}
            className={dockBtnClass(activePanel === 'whiteboard')}
          >
            <IconWhiteboard className="w-5 h-5" />
            <span className="hidden xl:inline">Board</span>
          </button>

          <button
            type="button"
            onClick={() => setActivePanel(activePanel === 'transcript' ? 'none' : 'transcript')}
            aria-label="Toggle live transcript"
            aria-pressed={activePanel === 'transcript'}
            className={dockBtnClass(activePanel === 'transcript')}
          >
            <IconCaptions className="w-5 h-5" />
            <span className="hidden xl:inline">Transcript</span>
          </button>

          {isHost && (
            <button
              type="button"
              onClick={() => setActivePanel(activePanel === 'intelligence' ? 'none' : 'intelligence')}
              aria-label="Toggle host controls and estimates"
              aria-pressed={activePanel === 'intelligence'}
              className={dockBtnClass(activePanel === 'intelligence')}
            >
              <IconAttention className="w-5 h-5" />
              <span className="hidden xl:inline">Host</span>
            </button>
          )}
        </div>

        {/* Right: Overflow Sheet + Leave / End */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            data-testid="dock-more-btn"
            onClick={() => setShowMoreSheet(true)}
            aria-label="More meeting tools and signals"
            className={dockBtnClass(showMoreSheet)}
          >
            <IconMore className="w-5 h-5" />
          </button>

          {isHost && (
            <button
              type="button"
              data-testid="end-for-all-btn"
              onClick={() => setShowEndConfirm(true)}
              disabled={isEnding || isLeaving}
              className="hidden sm:inline-flex min-h-[44px] px-3.5 rounded-sm bg-[var(--status-danger)] text-[var(--status-danger-ink)] items-center justify-center gap-2 text-[13px] font-medium hover:opacity-90 disabled:opacity-50"
            >
              <IconEndCall className="w-4 h-4" />
              <span>End</span>
            </button>
          )}

          <button
            type="button"
            data-testid="leave-meeting-btn"
            onClick={handleLeave}
            disabled={isLeaving || isEnding}
            aria-label="Leave meeting"
            className="min-w-[44px] min-h-[44px] px-3 rounded-sm bg-[var(--surface-2)] hover:bg-[var(--surface-3)] border border-[var(--border-control)] text-[var(--ink-primary)] inline-flex items-center justify-center gap-1.5 text-[13px] font-medium disabled:opacity-50"
          >
            <IconLeave className="w-5 h-5 text-[var(--status-danger)]" />
            <span className="hidden sm:inline">Leave</span>
          </button>
        </div>
      </div>

      {/* Overflow Sheet (360px Mobile Dock Tools + Signals + Keyboard Shortcut Toggle) */}
      <Modal
        isOpen={showMoreSheet}
        onClose={() => setShowMoreSheet(false)}
        title="Meeting tools and preferences"
      >
        <div className="flex flex-col gap-5">
          <div className="grid grid-cols-2 gap-2.5 md:hidden">
            <Button
              variant="secondary"
              onClick={() => {
                setActivePanel(activePanel === 'chat' ? 'none' : 'chat');
                setShowMoreSheet(false);
              }}
            >
              <IconChat className="w-4 h-4" />
              Chat
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setActivePanel(activePanel === 'whiteboard' ? 'none' : 'whiteboard');
                setShowMoreSheet(false);
              }}
            >
              <IconWhiteboard className="w-4 h-4" />
              Whiteboard
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setActivePanel(activePanel === 'transcript' ? 'none' : 'transcript');
                setShowMoreSheet(false);
              }}
            >
              <IconCaptions className="w-4 h-4" />
              Transcript
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                void toggleScreenShare();
                setShowMoreSheet(false);
              }}
            >
              <IconScreenShare className="w-4 h-4" />
              Share
            </Button>
            {isHost && (
              <Button
                variant="secondary"
                className="col-span-2"
                onClick={() => {
                  setActivePanel(activePanel === 'intelligence' ? 'none' : 'intelligence');
                  setShowMoreSheet(false);
                }}
              >
                <IconAttention className="w-4 h-4" />
                Host controls &amp; estimates
              </Button>
            )}
          </div>

          <div>
            <p className="text-[12px] font-mono uppercase tracking-[0.05em] text-[var(--ink-muted)] mb-2.5">
              Quick signals (non-verbal)
            </p>
            <div className="grid grid-cols-2 gap-2">
              {SIGNALS.map((sig) => (
                <Button
                  key={sig.code}
                  type="button"
                  variant="secondary"
                  onClick={() => sendSignal(sig.code)}
                >
                  <span className="font-mono text-[12px]">{sig.code}</span>
                  <span>{sig.label}</span>
                </Button>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-[var(--border-hairline)]">
            <Switch
              testId="room-shortcuts-switch"
              checked={shortcutsEnabled}
              onChange={setShortcutsEnabled}
              label="Single-key shortcuts (M, V, C, W)"
              description="Automatically suspended while typing in inputs. Turn off to avoid accidental triggers."
            />
          </div>

          {isHost && (
            <div className="pt-3 border-t border-[var(--border-hairline)] sm:hidden">
              <Button
                type="button"
                variant="danger"
                fullWidth
                onClick={() => {
                  setShowMoreSheet(false);
                  setShowEndConfirm(true);
                }}
              >
                <IconEndCall className="w-4 h-4" />
                End meeting for everyone
              </Button>
            </div>
          )}
        </div>
      </Modal>

      {/* Accessible End-for-All Confirmation Modal (replaces browser confirm()) */}
      <Modal
        isOpen={showEndConfirm}
        onClose={() => setShowEndConfirm(false)}
        title="End meeting for all participants?"
      >
        <p className="text-[14px] text-[var(--ink-muted)] mb-6 leading-relaxed">
          All participants will be disconnected immediately. If speech captions were enabled, Nexus will trigger the final Gemini debrief generation.
        </p>
        <div className="flex flex-wrap items-center justify-end gap-3">
          <Button variant="secondary" onClick={() => setShowEndConfirm(false)} disabled={isEnding}>
            Cancel
          </Button>
          <Button variant="danger" isLoading={isEnding} onClick={handleEndForAll}>
            End meeting for all
          </Button>
        </div>
      </Modal>
    </>
  );
};

export default ControlBar;
