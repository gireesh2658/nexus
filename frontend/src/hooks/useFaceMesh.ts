import { useEffect, useRef, useState } from 'react';
import { FocusStateMachine } from '../utils/focusStateMachine';
import { evaluateFaceLandmarks } from '../utils/focusMath';

declare const window: Record<string, unknown>;
interface IFaceMesh {
  setOptions: (options: unknown) => void;
  onResults: (callback: (results: Results) => void) => void;
  send: (params: { image: HTMLVideoElement }) => Promise<void>;
  close: () => void;
  initialize: () => Promise<void>;
}
const FaceMesh = window.FaceMesh as unknown as new (options: unknown) => IFaceMesh;

type Landmark = { x: number; y: number; z: number };
type Results = { multiFaceLandmarks?: Landmark[][] };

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
  const faceMeshRef = useRef<InstanceType<typeof FaceMesh> | null>(null);
  const focusMachineRef = useRef<FocusStateMachine>(new FocusStateMachine());
  const isSpeakingRef = useRef<boolean>(isSpeaking);
  isSpeakingRef.current = isSpeaking;

  const lastFrameTimeRef = useRef<number>(0);
  const requestAnimationFrameRef = useRef<number>(0);

  useEffect(() => {
    if (!enabled) {
      focusMachineRef.current.reset();
      setIsLookingAway(false);
      return;
    }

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
      (window as any).__nexus_simulate_landmarks = handleResults;
    }

    if (!stream || stream.getVideoTracks().length === 0) {
      return () => {
        if (import.meta.env.DEV || import.meta.env.MODE === 'test') {
          if ((window as any).__nexus_simulate_landmarks === handleResults) {
            delete (window as any).__nexus_simulate_landmarks;
          }
        }
      };
    }

    if (!videoRef.current) {
      const video = document.createElement('video');
      video.muted = true;
      video.playsInline = true;
      video.srcObject = stream;
      video.play().catch(e => console.error('Error playing stream:', e));
      videoRef.current = video;
    } else {
      videoRef.current.srcObject = stream;
    }

    const FaceMeshClass = (window as any).FaceMesh;
    if (FaceMeshClass) {
      try {
        const faceMesh = new FaceMeshClass({
          locateFile: (file: string) => `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/${file}`,
        });

        faceMesh.setOptions({
          maxNumFaces: 1,
          refineLandmarks: true,
          minDetectionConfidence: 0.5,
          minTrackingConfidence: 0.5,
        });

        faceMesh.onResults(handleResults);
        faceMeshRef.current = faceMesh;

        // Custom 10FPS execution loop
        const processFrame = async () => {
          const now = performance.now();
          if (now - lastFrameTimeRef.current >= 100) { // 100ms = 10 FPS
             lastFrameTimeRef.current = now;
             if (videoRef.current && videoRef.current.readyState >= 2 && videoRef.current.videoWidth > 0) {
               try {
                 await faceMeshRef.current?.send({ image: videoRef.current });
               } catch (err) {
                 console.error('FaceMesh tracking error:', err);
               }
             }
          }
          requestAnimationFrameRef.current = requestAnimationFrame(processFrame);
        };

        // Initialize before processing
        faceMesh.initialize().then(() => {
          processFrame();
        }).catch((err: unknown) => {
          console.warn('FaceMesh failed to initialize:', err);
        });
      } catch (err) {
        console.warn('Error instantiating FaceMesh:', err);
      }
    }

    return () => {
      cancelAnimationFrame(requestAnimationFrameRef.current);
      if (import.meta.env.DEV || import.meta.env.MODE === 'test') {
        if ((window as any).__nexus_simulate_landmarks === handleResults) {
          delete (window as any).__nexus_simulate_landmarks;
        }
      }
      if (faceMeshRef.current) {
        faceMeshRef.current.close();
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
    };
  }, [stream?.getVideoTracks()[0]?.id, enabled]);

  return { focusScore, isLookingAway, isUnavailable };
};
