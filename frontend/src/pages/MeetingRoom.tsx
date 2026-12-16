import { useEffect, useState } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { LiveKitRoom, PreJoin, type LocalUserChoices } from '@livekit/components-react';
import '@livekit/components-styles';
import { motion } from 'framer-motion';
import { useAuthStore } from '../store/authStore';
import { useMeetingStore } from '../store/meetingStore';
import { useThemeStore } from '../store/themeStore';
import api from '../services/api';
import LiveKitGrid from '../components/meeting/LiveKitGrid';
import ControlBar from '../components/meeting/ControlBar';
import HostDashboard from '../components/meeting/HostDashboard';
import ChatPanel from '../components/meeting/ChatPanel';
import WhiteboardPanel from '../components/meeting/WhiteboardPanel';
import TranscriptPanel from '../components/meeting/TranscriptPanel';
import SocketListener from '../components/meeting/SocketListener';
import { ClosedCaptions } from '../components/ClosedCaptions';
import { TelemetryTracker } from '../components/TelemetryTracker';
import { socketService } from '../services/socket';
import { Badge } from '../components/ui/Badge';
import { NexusMark } from '../components/icons/NexusIcons';
import { MOTION_SPRINGS } from '../utils/motion';
import { AlertTriangle, Clock, Sun, Moon, X } from 'lucide-react';
import toast from 'react-hot-toast';

const formatTime = (seconds: number) => {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
};

const isTypingTarget = (target: EventTarget | null) => {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
};

const MeetingRoom = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const navState = (location.state as { skipConsentAnalytics?: boolean } | null) || null;

  const user = useAuthStore((state) => state.user);
  const activePanel = useMeetingStore((state) => state.activePanel);
  const setActivePanel = useMeetingStore((state) => state.setActivePanel);
  const setConsentGiven = useMeetingStore((state) => state.setConsentGiven);
  const consentGiven = useMeetingStore((state) => state.consentGiven);
  const { theme, toggleTheme, shortcutsEnabled, isMotionReduced } = useThemeStore();

  const [token, setToken] = useState<string>('');
  const [wsUrl, setWsUrl] = useState<string>('');
  const [isHost, setIsHost] = useState<boolean>(false);
  const [preJoinChoices, setPreJoinChoices] = useState<LocalUserChoices | undefined>(undefined);

  const [meetingState, setMeetingState] = useState<'initializing' | 'waiting' | 'active' | 'ended'>('active');
  const [actualStartTime, setActualStartTime] = useState<Date | null>(null);
  const [elapsedSecs, setElapsedSecs] = useState<number>(0);
  const [scheduledDurationMins, setScheduledDurationMins] = useState<number>(60);
  const [warningLevel, setWarningLevel] = useState<'none' | 'yellow' | 'red'>('none');

  const reduced = isMotionReduced();

  useEffect(() => {
    const fetchToken = async () => {
      try {
        const { data } = await api.get(`/meetings/room/${id}/token`);
        setToken(data.token);
        setWsUrl(data.wsUrl);
        if (data.isHost !== undefined) setIsHost(data.isHost);

        if (navState?.skipConsentAnalytics) {
          setConsentGiven(false);
        } else if (data.consentGiven !== undefined) {
          const prefs = useMeetingStore.getState().sessionAiPrefs;
          setConsentGiven(Boolean(data.consentGiven) && prefs.telemetry);
        }

        if (data.meetingId) {
          useMeetingStore.getState().setCurrentMeeting({
            id: data.meetingId,
            roomCode: id || '',
            title: '',
            hostId: data.hostId || '',
            scheduledAt: '',
            scheduledDurationMins: data.scheduledDurationMins || 60,
            status: 'active',
            analyticsEnabled: true,
            moderationEnabled: true,
            waitingRoomEnabled: false,
            createdAt: '',
          });
        }
        if (data.scheduledDurationMins) setScheduledDurationMins(data.scheduledDurationMins);
      } catch {
        toast.error('Failed to join meeting room');
        navigate('/dashboard');
      }
    };
    if (id) void fetchToken();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, navigate]);

  useEffect(() => {
    if (preJoinChoices) {
      const socket = socketService.connect();

      socket.emit('join-room', {
        meetingId: id,
        roomCode: id,
      });

      socket.on('waiting-room-status', () => setMeetingState('waiting'));
      socket.on('admitted', (data: { actualStartTime?: Date | string }) => {
        if (data?.actualStartTime) setActualStartTime(new Date(data.actualStartTime));
        setMeetingState('active');
      });
      socket.on('meeting-started', (data: { actualStartTime?: Date | string }) => {
        if (data?.actualStartTime) setActualStartTime(new Date(data.actualStartTime));
        setMeetingState('active');
      });
      socket.on('user-joined', (data: { actualStartTime?: Date | string }) => {
        if (data?.actualStartTime) setActualStartTime(new Date(data.actualStartTime));
        setMeetingState((prev) => (prev === 'waiting' ? 'waiting' : 'active'));
      });
      socket.on('room-status', (data: { status?: string; actualStartTime?: Date | string }) => {
        if (data?.actualStartTime) setActualStartTime(new Date(data.actualStartTime));
        if (data?.status === 'waiting') setMeetingState('waiting');
        else if (data?.status === 'ended') setMeetingState('ended');
        else setMeetingState('active');
      });
      let hasHandledEnd = false;
      const handleMeetingEnded = (data?: { meetingId?: string; redirectAfter?: number }) => {
        if (hasHandledEnd) return;
        hasHandledEnd = true;
        setMeetingState('ended');
        const targetId = data?.meetingId || id;
        setTimeout(() => {
          navigate(`/meeting/${targetId}/summary`);
        }, data?.redirectAfter || 2000);
      };

      socket.on('meeting-ended', handleMeetingEnded);
      socket.on('meeting-ended-by-host', handleMeetingEnded);
      socket.on('denied', () => {
        toast.error('The host denied your entry.');
        navigate('/dashboard');
      });
    }

    return () => {
      const s = socketService.getSocket();
      s?.off('waiting-room-status');
      s?.off('admitted');
      s?.off('meeting-started');
      s?.off('user-joined');
      s?.off('room-status');
      s?.off('meeting-ended');
      s?.off('meeting-ended-by-host');
      s?.off('denied');
    };
  }, [preJoinChoices, id, user, navigate]);

  // Single-key shortcuts (WCAG 2.1.4: disabled while typing and toggleable)
  useEffect(() => {
    if (!shortcutsEnabled || !preJoinChoices) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || isTypingTarget(e.target)) return;
      const key = e.key.toLowerCase();
      if (key === 'c') {
        setActivePanel(activePanel === 'transcript' ? 'none' : 'transcript');
      } else if (key === 'w') {
        setActivePanel(activePanel === 'whiteboard' ? 'none' : 'whiteboard');
      } else if (key === 'h' && isHost) {
        setActivePanel(activePanel === 'intelligence' ? 'none' : 'intelligence');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [shortcutsEnabled, preJoinChoices, activePanel, setActivePanel, isHost]);

  useEffect(() => {
    if (meetingState === 'active' && actualStartTime) {
      const interval = setInterval(() => {
        const elapsed = Math.floor((Date.now() - actualStartTime.getTime()) / 1000);
        setElapsedSecs(elapsed);
        const remaining = scheduledDurationMins * 60 - elapsed;
        if (remaining <= 0) setWarningLevel('red');
        else if (remaining <= 300) setWarningLevel('yellow');
        else setWarningLevel('none');
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [meetingState, actualStartTime, scheduledDurationMins]);

  const isWhiteboardStage = activePanel === 'whiteboard';
  const showSideDrawer =
    activePanel === 'chat' ||
    activePanel === 'transcript' ||
    activePanel === 'intelligence';

  const renderDrawerContent = () => {
    if (activePanel === 'chat') return <ChatPanel />;
    if (activePanel === 'transcript') return <TranscriptPanel />;
    if (activePanel === 'intelligence' && isHost) {
      return (
        <>
          <div className="px-4 py-3 border-b border-[var(--border-hairline)] flex items-center justify-between">
            <span className="font-semibold text-[14px] text-[var(--ink-primary)]">
              Host Controls &amp; Estimates
            </span>
            <button
              type="button"
              onClick={() => setActivePanel('none')}
              aria-label="Close host drawer"
              className="min-w-[44px] min-h-[44px] -mr-2 rounded-sm hover:bg-[var(--surface-2)] inline-flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <HostDashboard meetingId={id || ''} />
        </>
      );
    }
    return null;
  };

  if (!token || !wsUrl) {
    return (
      <div className="w-screen h-screen bg-[var(--surface-canvas)] text-[var(--ink-primary)] flex flex-col items-center justify-center gap-3">
        <div className="w-8 h-8 border-2 border-[var(--accent-live)] border-t-transparent rounded-full animate-spin" />
        <p className="text-[13px] font-mono text-[var(--ink-muted)]">Requesting room token...</p>
      </div>
    );
  }

  if (!preJoinChoices) {
    return (
      <div className="min-h-screen w-full bg-[var(--surface-canvas)] text-[var(--ink-primary)] flex flex-col items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-2xl mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <NexusMark className="w-5 h-5" />
            <div>
              <h1 className="text-[18px] font-semibold">Confirm LiveKit Hardware</h1>
              <p className="text-[12px] font-mono text-[var(--ink-muted)]">
                ROOM {id} · Telemetry {consentGiven ? 'enabled' : 'paused'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            className="min-w-[44px] min-h-[44px] rounded-sm border border-[var(--border-control)] bg-[var(--surface-1)] hover:bg-[var(--surface-2)] inline-flex items-center justify-center"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>

        <motion.div
          layoutId={reduced ? undefined : 'lobby-local-preview'}
          transition={MOTION_SPRINGS.snappy}
          className="p-5 sm:p-6 rounded-lg bg-[var(--surface-1)] border border-[var(--border-control)] shadow-matte-lg max-w-2xl w-full"
        >
          <PreJoin
            defaults={{ videoEnabled: true, audioEnabled: true, username: user?.name || '' }}
            onSubmit={(values) => setPreJoinChoices(values)}
            className="nexus-prejoin"
          />
        </motion.div>
        <style>{`
          .nexus-prejoin .lk-prejoin { background: transparent !important; color: var(--ink-primary) !important; padding: 0 !important; }
          .nexus-prejoin .lk-video-container { border-radius: 8px !important; overflow: hidden; border: 1px solid var(--border-control); background: var(--surface-2) !important; }
          .nexus-prejoin .lk-button-group { display: inline-flex; flex-wrap: nowrap; }
          .nexus-prejoin .lk-button-group .lk-button,
          .nexus-prejoin .lk-device-menu > button {
            background: var(--surface-2) !important;
            color: var(--ink-primary) !important;
            border: 1px solid var(--border-control) !important;
            border-radius: 4px !important;
            font-weight: 500 !important;
            min-height: 44px !important;
          }
          .nexus-prejoin .lk-form-control { background: var(--surface-2) !important; border: 1px solid var(--border-control) !important; border-radius: 4px !important; color: var(--ink-primary) !important; min-height: 44px !important; }
          .nexus-prejoin .lk-username-container { align-items: stretch; gap: 0.75rem; }
          .nexus-prejoin .lk-join-button {
            background: var(--cta-bg) !important;
            color: var(--cta-ink) !important;
            border: 1px solid transparent !important;
            border-radius: 4px !important;
            font-weight: 600 !important;
            min-height: 44px !important;
            padding: 0 1.25rem !important;
          }
        `}</style>
      </div>
    );
  }

  if (meetingState === 'waiting') {
    return (
      <div className="w-screen h-screen bg-[var(--surface-canvas)] text-[var(--ink-primary)] flex flex-col items-center justify-center p-6">
        <div className="p-8 max-w-md w-full bg-[var(--surface-1)] rounded-lg border border-[var(--border-control)] text-center flex flex-col items-center gap-4">
          <Clock className="w-7 h-7 text-[var(--accent-live)]" />
          <h2 className="text-[18px] font-semibold">Waiting for host admission</h2>
          <p className="text-[14px] text-[var(--ink-muted)]">
            Room {id} uses a waiting room. You will enter automatically once admitted.
          </p>
        </div>
      </div>
    );
  }

  if (meetingState === 'ended') {
    return (
      <div className="w-screen h-screen bg-[var(--surface-canvas)] text-[var(--ink-primary)] flex flex-col items-center justify-center p-6">
        <div className="p-8 max-w-md w-full bg-[var(--surface-1)] rounded-lg border border-[var(--border-control)] text-center">
          <h2 className="text-[20px] font-semibold mb-2">Meeting ended</h2>
          <p className="text-[14px] text-[var(--ink-muted)] mb-5">
            Redirecting to debrief summary...
          </p>
          <div className="w-7 h-7 border-2 border-[var(--accent-live)] border-t-transparent rounded-full animate-spin mx-auto" />
        </div>
      </div>
    );
  }

  return (
    <LiveKitRoom
      video={preJoinChoices.videoEnabled}
      audio={preJoinChoices.audioEnabled}
      token={token}
      serverUrl={wsUrl}
      connect={meetingState === 'active'}
      style={{ height: '100dvh', width: '100vw', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}
      className="bg-[var(--surface-canvas)] text-[var(--ink-primary)]"
      onDisconnected={() => navigate('/dashboard')}
    >
      <SocketListener />

      {/* Top Slim Telemetry Strip (no blur) */}
      <header className="h-12 shrink-0 border-b border-[var(--border-hairline)] bg-[var(--surface-1)] px-3 sm:px-4 flex items-center justify-between gap-2 z-30">
        <div className="flex items-center gap-2.5 min-w-0">
          <NexusMark className="w-4 h-4 shrink-0" />
          <span className="font-mono text-[13px] font-medium tabular-nums">
            {formatTime(elapsedSecs)}
          </span>
          <span className="hidden sm:inline font-mono text-[12px] text-[var(--ink-muted)] truncate">
            ROOM {id}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {warningLevel !== 'none' && (
            <Badge tone={warningLevel === 'red' ? 'danger' : 'warning'}>
              <span className="inline-flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                {warningLevel === 'red' ? 'Time elapsed' : '5m left'}
              </span>
            </Badge>
          )}
          <Badge tone={consentGiven ? 'live' : 'neutral'}>
            {consentGiven ? 'Telemetry active' : 'Telemetry off'}
          </Badge>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            className="min-w-[44px] min-h-[44px] px-2 rounded-sm border border-[var(--border-hairline)] hover:bg-[var(--surface-2)] inline-flex items-center justify-center"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Main Call Stage + Optional Right Drawer */}
      <main className="flex-1 min-h-0 flex flex-col md:flex-row relative overflow-hidden">
        <h1 className="sr-only">Live meeting room {id}</h1>
        <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
          {isWhiteboardStage ? (
            <>
              <LiveKitGrid filmstripOnly />
              <div className="flex-1 min-h-0 p-2 sm:p-3">
                <WhiteboardPanel />
              </div>
            </>
          ) : (
            <LiveKitGrid />
          )}
        </div>

        {showSideDrawer && (
          <motion.aside
            initial={reduced ? false : { x: 24, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={MOTION_SPRINGS.snappy}
            className="w-full md:w-[340px] lg:w-[360px] h-1/2 md:h-full shrink-0 bg-[var(--surface-1)] border-t md:border-t-0 md:border-l border-[var(--border-control)] flex flex-col z-20 overflow-hidden"
          >
            {renderDrawerContent()}
          </motion.aside>
        )}
      </main>

      <ClosedCaptions />
      <TelemetryTracker />
      <ControlBar isHost={isHost} />
    </LiveKitRoom>
  );
};

export default MeetingRoom;
