import { useEffect, useRef, useState } from 'react';
import { FocusStateMachine } from '../utils/focusStateMachine';
import { evaluateFaceLandmarks } from '../utils/focusMath';

interface IFaceMesh {
  setOptions: (options: unknown) => void;
  onResults: (callback: (results: Results) => void) => void;
  send: (params: { image: HTMLVideoElement }) => Promise<void>;
  close: () => void;
  initialize: () => Promise<void>;
}

type Landmark = { x: number; y: number; z: number };
type Results = { multiFaceLandmarks?: Landmark[][] };

interface WindowWithFaceMesh extends Window {
  FaceMesh?: new (options: unknown) => IFaceMesh;
  __nexus_simulate_landmarks?: (results: Results) => unknown;
}

interface UseFaceMeshProps {
  stream: MediaStream | null;
  enabled: boolean;
  isSpeaking?: boolean;
  meetingId?: string;
  token?: string;
  userId?: string;
}

/**
 * Aspect-corrected FaceMesh Hook with Iris Gaze, Speech Suppression,
 * and Temporal Hysteresis State Machine.
 */
export const useFaceMesh = ({ stream, enabled, isSpeaking = false }: UseFaceMeshProps) => {
  const [focusScore, setFocusScore] = useState<number>(100);
  const [isLookingAway, setIsLookingAway] = useState(false);
  const [isUnavailable, setIsUnavailable] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const faceMeshRef = useRef<IFaceMesh | null>(null);
  const focusMachineRef = useRef<FocusStateMachine>(new FocusStateMachine());
  const isSpeakingRef = useRef<boolean>(isSpeaking);

  const lastFrameTimeRef = useRef<number>(0);
  const requestAnimationFrameRef = useRef<number>(0);

  useEffect(() => {
    isSpeakingRef.current = isSpeaking;
  }, [isSpeaking]);

  const videoTrackId = stream?.getVideoTracks()[0]?.id;

  useEffect(() => {
    if (!enabled) {
      focusMachineRef.current.reset();
      return;
    }

    const win = window as unknown as WindowWithFaceMesh;

    const handleResults = (results: Results) => {
      const now = performance.now();

      if (!results.multiFaceLandmarks || results.multiFaceLandmarks.length === 0) {
        const res = focusMachineRef.current.processFrame(null, now);
        setFocusScore(res.focusScore);
        setIsLookingAway(res.isLookingAway);
        setIsUnavailable(res.isUnavailable);
        return;
      }

      const landmarks = results.multiFaceLandmarks[0];
      const videoEl = videoRef.current;
      const aspectRatio = (videoEl && videoEl.videoWidth > 0 && videoEl.videoHeight > 0)
        ? videoEl.videoWidth / videoEl.videoHeight
        : 16 / 9;

      const metrics = evaluateFaceLandmarks(landmarks, aspectRatio, isSpeakingRef.current);

      const res = focusMachineRef.current.processFrame(metrics.rawScore, now);
      setFocusScore(res.focusScore);
      setIsLookingAway(res.isLookingAway);
      setIsUnavailable(res.isUnavailable);

      return res;
    };

    if (import.meta.env.DEV || import.meta.env.MODE === 'test') {
      win.__nexus_simulate_landmarks = handleResults;
    }

    if (!stream || stream.getVideoTracks().length === 0) {
      return () => {
        if (import.meta.env.DEV || import.meta.env.MODE === 'test') {
          if (win.__nexus_simulate_landmarks === handleResults) {
            delete win.__nexus_simulate_landmarks;
          }
        }
      };
    }

    if (!videoRef.current) {
      const video = document.createElement('video');
      video.muted = true;
      video.playsInline = true;
      video.srcObject = stream;
      video.play().catch(() => {
        // Autoplay may wait for browser interaction
      });
      videoRef.current = video;
    } else {
      videoRef.current.srcObject = stream;
    }

    const FaceMeshClass = win.FaceMesh;
    if (FaceMeshClass) {
      try {
        const faceMesh = new FaceMeshClass({
          locateFile: (file: string) => `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh@0.4.1633559619/${file}`,
        });

        faceMesh.setOptions({
          maxNumFaces: 1,
          refineLandmarks: true,
          minDetectionConfidence: 0.5,
          minTrackingConfidence: 0.5,
        });

        faceMesh.onResults(handleResults);
        faceMeshRef.current = faceMesh;

        const processFrame = async () => {
          const now = performance.now();
          if (now - lastFrameTimeRef.current >= 100) {
            lastFrameTimeRef.current = now;
            if (videoRef.current && videoRef.current.readyState >= 2 && videoRef.current.videoWidth > 0) {
              try {
                await faceMeshRef.current?.send({ image: videoRef.current });
              } catch {
                // Transient frame decode skip during camera resize/stop
              }
            }
          }
          requestAnimationFrameRef.current = requestAnimationFrame(processFrame);
        };

        faceMesh.initialize().then(() => {
          processFrame();
        }).catch(() => {
          if (import.meta.env.DEV) {
            console.warn('FaceMesh initialization unavailable.');
          }
        });
      } catch {
        if (import.meta.env.DEV) {
          console.warn('FaceMesh could not be instantiated.');
        }
      }
    }

    return () => {
      cancelAnimationFrame(requestAnimationFrameRef.current);
      if (import.meta.env.DEV || import.meta.env.MODE === 'test') {
        if (win.__nexus_simulate_landmarks === handleResults) {
          delete win.__nexus_simulate_landmarks;
        }
      }
      if (faceMeshRef.current) {
        faceMeshRef.current.close();
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
    };
  }, [stream, videoTrackId, enabled]);

  return {
    focusScore: enabled ? focusScore : 100,
    isLookingAway: enabled ? isLookingAway : false,
    isUnavailable: enabled ? isUnavailable : false,
  };
};
