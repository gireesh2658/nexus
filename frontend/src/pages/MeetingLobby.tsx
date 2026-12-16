import { useEffect, useState, useRef, useCallback } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, ShieldCheck, Sun, Moon } from 'lucide-react';
import { meetingService } from '../services/meetingService';
import api from '../services/api';
import { useAuthStore } from '../store/authStore';
import { useMeetingStore } from '../store/meetingStore';
import { useThemeStore } from '../store/themeStore';
import type { Meeting } from '../types';
import { calculateRms } from '../utils/audioMath';
import { MOTION_SPRINGS } from '../utils/motion';
import toast from 'react-hot-toast';
import {
  NexusMark,
  IconMic,
  IconMicOff,
  IconCamera,
  IconCameraOff,
} from '../components/icons/NexusIcons';
import { Button } from '../components/ui/Button';
import { Switch } from '../components/ui/Switch';
import { Badge } from '../components/ui/Badge';
import { ErrorBanner, PermissionDeniedCard, Skeleton } from '../components/ui/States';

const MeetingLobby = () => {
  const { roomId } = useParams<{ roomId: string }>();
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const updateUser = useAuthStore((s) => s.updateUser);
  const { theme, toggleTheme, isMotionReduced } = useThemeStore();

  const [meeting, setMeeting] = useState<Meeting | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Per-purpose consent switches (calibrated individually instead of a bundled checkbox)
  const [telemetryOptIn, setTelemetryOptIn] = useState<boolean>(
    user?.aiPreferences?.focusDetection ?? true
  );
  const [captionsOptIn, setCaptionsOptIn] = useState<boolean>(
    user?.aiPreferences?.transcription ?? true
  );
  const [isJoining, setIsJoining] = useState(false);

  const { isMicMuted, isCameraOff, toggleMic, toggleCamera } = useMeetingStore();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [micLevel, setMicLevel] = useState(0);

  const reduced = isMotionReduced();
  const displayedMicLevel = !localStream || isMicMuted ? 0 : micLevel;

  const initPreview = useCallback(async () => {
    setPermissionDenied(false);
    try {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      streamRef.current = stream;
      setLocalStream(stream);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch {
      setPermissionDenied(true);
    }
  }, []);

  // Measure real RMS mic level for hardware readiness feedback
  useEffect(() => {
    if (!localStream || isMicMuted) {
      return;
    }
    const audioTracks = localStream.getAudioTracks();
    if (audioTracks.length === 0) return;

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    let rafId = 0;
    let ctx: AudioContext | null = null;
    try {
      ctx = new AudioCtx();
      const src = ctx.createMediaStreamSource(localStream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      src.connect(analyser);
      const buf = new Uint8Array(analyser.fftSize);

      const sample = () => {
        analyser.getByteTimeDomainData(buf);
        const rms = calculateRms(buf);
        setMicLevel(Math.min(100, Math.round(rms * 320)));
        rafId = requestAnimationFrame(sample);
      };
      rafId = requestAnimationFrame(sample);
    } catch {
      // Non-fatal in environments without WebAudio
    }

    return () => {
      cancelAnimationFrame(rafId);
      if (ctx) {
        void ctx.close().catch(() => {});
      }
    };
  }, [localStream, isMicMuted]);

  const fetchMeeting = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      if (!roomId) return;
      const data = await meetingService.getMeetingByRoomCode(roomId);
      const m = data.meeting;

      if (!m) {
        setLoadError('Meeting not found or access revoked.');
        return;
      }
      if (m.status === 'ended') {
        toast('This meeting has ended. Opening debrief summary.');
        navigate(`/meeting/${m.id}/summary`);
        return;
      }
      if (m.status === 'expired' || m.status === 'cancelled') {
        setLoadError(`Cannot join: this meeting is ${m.status}.`);
        return;
      }

      setMeeting(m);
      void initPreview();
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { error?: string } } };
      setLoadError(axiosErr.response?.data?.error || 'Could not verify room status.');
    } finally {
      setIsLoading(false);
    }
  }, [roomId, navigate, initPreview]);

  useEffect(() => {
    const t = setTimeout(() => { void fetchMeeting(); }, 0);
    return () => {
      clearTimeout(t);
      streamRef.current?.getTracks().forEach((tr) => tr.stop());
    };
  }, [fetchMeeting]);

  useEffect(() => {
    if (localStream) {
      localStream.getAudioTracks().forEach((t) => { t.enabled = !isMicMuted; });
      localStream.getVideoTracks().forEach((t) => { t.enabled = !isCameraOff; });
    }
  }, [isMicMuted, isCameraOff, localStream]);

  const enterRoom = async (withAnalyticsConsent: boolean) => {
    if (!meeting || isJoining) return;
    setIsJoining(true);
    try {
      const store = useMeetingStore.getState();
      if (withAnalyticsConsent && meeting.analyticsEnabled) {
        await meetingService.giveConsent(meeting.id, true);
        // Persist user's per-purpose preferences cleanly so backend egress honors captions toggle too
        try {
          const updated = await api.patch('/auth/profile', {
            aiPreferences: {
              focusDetection: telemetryOptIn,
              transcription: captionsOptIn,
            },
          });
          if (updated.data?.user) updateUser(updated.data.user);
        } catch {
          // Profile preference sync failure should not block entering with explicit consent
        }
        store.setConsentGiven(telemetryOptIn);
        store.setSessionAiPrefs({ telemetry: telemetryOptIn, captions: captionsOptIn });
      } else {
        // Explicitly clear room consent when entering without analytics so server egress stands down
        if (meeting.analyticsEnabled) {
          await meetingService.giveConsent(meeting.id, false);
        }
        store.setConsentGiven(false);
        store.setSessionAiPrefs({ telemetry: false, captions: false });
      }

      localStream?.getTracks().forEach((t) => t.stop());
      navigate(`/room/${roomId}`, { state: { fromLobby: true, skipConsentAnalytics: !withAnalyticsConsent } });
    } catch (err: unknown) {
      setIsJoining(false);
      const axiosErr = err as { response?: { data?: { error?: string } } };
      toast.error(axiosErr.response?.data?.error || 'Failed to record room consent.');
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[var(--surface-canvas)] text-[var(--ink-primary)] p-6 flex items-center justify-center">
        <div className="max-w-[1040px] w-full grid grid-cols-1 lg:grid-cols-12 gap-8">
          <Skeleton className="lg:col-span-6 aspect-video w-full" />
          <div className="lg:col-span-6 flex flex-col gap-4">
            <Skeleton className="h-8 w-2/3" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (loadError || !meeting) {
    return (
      <div className="min-h-screen bg-[var(--surface-canvas)] text-[var(--ink-primary)] p-6 flex flex-col items-center justify-center gap-6">
        <div className="max-w-lg w-full">
          <ErrorBanner
            title="Unable to enter lobby"
            message={loadError || 'Meeting unavailable.'}
            onRetry={() => void fetchMeeting()}
          />
          <div className="mt-4">
            <Link to="/meetings" className="text-[14px] text-[var(--ink-muted)] hover:text-[var(--ink-primary)] inline-flex items-center gap-2">
              <ArrowLeft className="w-4 h-4" />
              Back to meetings
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const anyPurposeSelected = telemetryOptIn || captionsOptIn;

  return (
    <div className="min-h-screen bg-[var(--surface-canvas)] text-[var(--ink-primary)] flex flex-col">
      {/* Lobby Top Bar */}
      <header className="border-b border-[var(--border-hairline)] bg-[var(--surface-canvas)]">
        <div className="max-w-[1160px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              to="/dashboard"
              className="min-w-[44px] min-h-[44px] -ml-2 px-2.5 rounded-sm inline-flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-2)]"
              aria-label="Return to workspace dashboard"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <NexusMark className="w-5 h-5 shrink-0" />
            <div className="min-w-0">
              <h1 className="text-[15px] font-semibold truncate">{meeting.title}</h1>
              <p className="text-[12px] font-mono text-[var(--ink-muted)] tabular-nums truncate">
                ROOM {meeting.roomCode} · Host {(meeting.host as { name?: string })?.name || 'Host'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            className="min-w-[44px] min-h-[44px] rounded-sm border border-[var(--border-control)] bg-[var(--surface-1)] hover:bg-[var(--surface-2)] inline-flex items-center justify-center shrink-0"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-[1160px] w-full mx-auto px-4 sm:px-6 py-8 lg:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
        {/* Left Pane: Hardware Check & Live Video Preview */}
        <section aria-labelledby="lobby-hardware-heading" className="lg:col-span-6 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 id="lobby-hardware-heading" className="text-[13px] font-mono uppercase tracking-[0.05em] text-[var(--ink-muted)]">
              Hardware pre-flight
            </h2>
            <Badge tone={permissionDenied ? 'warning' : 'live'}>
              {permissionDenied ? 'Permission blocked' : 'Local preview only'}
            </Badge>
          </div>

          <motion.div
            layoutId={reduced ? undefined : 'lobby-local-preview'}
            transition={MOTION_SPRINGS.snappy}
            className="aspect-video w-full rounded-lg bg-[var(--surface-1)] border border-[var(--border-control)] overflow-hidden relative flex items-center justify-center shadow-matte"
          >
            {isCameraOff || permissionDenied ? (
              <div className="flex flex-col items-center gap-2 text-[var(--ink-muted)] px-4 text-center">
                <IconCameraOff className="w-8 h-8" />
                <span className="text-[13px]">
                  {permissionDenied ? 'Camera permission unavailable' : 'Camera preview muted'}
                </span>
              </div>
            ) : (
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover scale-x-[-1]"
              />
            )}

            <div className="absolute bottom-3 left-3 video-label text-[12px] font-medium">
              {user?.name || 'You'}
            </div>
          </motion.div>

          {/* Device Toggles + Live Audio Meter */}
          <div className="p-4 rounded-md bg-[var(--surface-1)] border border-[var(--border-hairline)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant={isMicMuted ? 'danger' : 'secondary'}
                onClick={toggleMic}
                aria-pressed={isMicMuted}
              >
                {isMicMuted ? <IconMicOff className="w-4 h-4" /> : <IconMic className="w-4 h-4" />}
                <span>{isMicMuted ? 'Unmute mic' : 'Mute mic'}</span>
              </Button>
              <Button
                type="button"
                variant={isCameraOff ? 'danger' : 'secondary'}
                onClick={toggleCamera}
                aria-pressed={isCameraOff}
              >
                {isCameraOff ? <IconCameraOff className="w-4 h-4" /> : <IconCamera className="w-4 h-4" />}
                <span>{isCameraOff ? 'Enable cam' : 'Mute cam'}</span>
              </Button>
            </div>

            <div className="flex items-center gap-3 min-w-[140px]">
              <span className="text-[11px] font-mono text-[var(--ink-muted)] shrink-0">INPUT</span>
              <div
                className="flex-1 h-2 rounded-xs bg-[var(--surface-2)] border border-[var(--border-hairline)] overflow-hidden"
                role="meter"
                aria-label="Microphone input level"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={displayedMicLevel}
              >
                <div
                  className="h-full bg-[var(--accent-live)] transition-[width] duration-[90ms]"
                  style={{ width: `${displayedMicLevel}%` }}
                />
              </div>
              <span className="text-[11px] font-mono text-[var(--ink-muted)] tabular-nums w-8 text-right">
                {displayedMicLevel}%
              </span>
            </div>
          </div>

          {permissionDenied && (
            <PermissionDeniedCard deviceLabel="Camera & Microphone" onRetry={() => void initPreview()} />
          )}
        </section>

        {/* Right Pane: Itemized Consent & Data-Boundary Ledger */}
        <section aria-labelledby="lobby-consent-heading" className="lg:col-span-6 flex flex-col gap-5">
          <div>
            <h2 id="lobby-consent-heading" className="text-[20px] font-semibold tracking-[-0.02em] text-[var(--ink-primary)]">
              Session privacy and telemetry consent
            </h2>
            <p className="text-[14px] text-[var(--ink-muted)] mt-1 leading-relaxed">
              Choose each pipeline individually. Video frames always remain in your browser.
            </p>
          </div>

          <div className="rounded-md bg-[var(--surface-1)] border border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)] px-4 py-1">
            {meeting.analyticsEnabled ? (
              <>
                <Switch
                  testId="consent-telemetry-switch"
                  checked={telemetryOptIn}
                  onChange={setTelemetryOptIn}
                  label="Focus telemetry estimates (optional)"
                  description="MediaPipe gaze + RMS audio run locally; 2s numeric estimate bands publish to LiveKit telemetry channel and persist in TimescaleDB focus_events for 90 days."
                />
                <Switch
                  testId="consent-captions-switch"
                  checked={captionsOptIn}
                  onChange={setCaptionsOptIn}
                  label="Live server captions & Gemini debriefs (optional)"
                  description="Room audio streams via LiveKit SFU to Nexus Analysis API (Faster-Whisper), persists transcripts in Postgres, and sends text to Google Gemini when the meeting ends."
                />
              </>
            ) : (
              <div className="py-4 text-[13px] text-[var(--ink-muted)]">
                Analytics and AI capture are disabled by the host for this meeting.
              </div>
            )}

            <div className="py-3.5 flex items-start gap-3">
              <ShieldCheck className="w-4 h-4 text-[var(--status-success)] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="text-[12px] text-[var(--ink-muted)] leading-relaxed">
                <span className="font-semibold text-[var(--ink-primary)] block mb-0.5">
                  Invite-only entry &amp; manual host moderation
                </span>
                Room tokens verify your signed invite membership. Hosts can mute, lock, spotlight, or remove participants. No automated toxicity classifier runs in this build.
              </div>
            </div>
          </div>

          {/* Equal-Weight Join Choices */}
          <div className="flex flex-col gap-3">
            {meeting.analyticsEnabled ? (
              <>
                <Button
                  data-testid="join-now-btn"
                  type="button"
                  variant="primary"
                  size="lg"
                  fullWidth
                  isLoading={isJoining}
                  disabled={!anyPurposeSelected}
                  onClick={() => void enterRoom(true)}
                >
                  <span>Consent to selected &amp; enter room</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Button>

                <Button
                  data-testid="join-without-analytics-btn"
                  type="button"
                  variant="secondary"
                  size="lg"
                  fullWidth
                  disabled={isJoining}
                  onClick={() => void enterRoom(false)}
                >
                  Join without analytics
                </Button>

                <p className="text-[12px] text-[var(--ink-muted)] leading-relaxed">
                  Entering without analytics disables focus telemetry transmission and clears server-side AI consent for your attendance in this session.
                </p>
              </>
            ) : (
              <Button
                data-testid="join-now-btn"
                type="button"
                variant="primary"
                size="lg"
                fullWidth
                isLoading={isJoining}
                onClick={() => void enterRoom(false)}
              >
                <span>Enter meeting room</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Button>
            )}
          </div>
        </section>
      </main>
    </div>
  );
};

export default MeetingLobby;
