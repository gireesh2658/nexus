import { useEffect, useRef, useState } from 'react';
import type * as FaceApiType from '@vladmandic/face-api';

interface UseEmotionDetectionProps {
  stream: MediaStream | null;
  enabled: boolean;
  intervalMs?: number;
}

export type Emotion = 'happy' | 'sad' | 'angry' | 'fearful' | 'disgusted' | 'surprised' | 'neutral';

export const useEmotionDetection = ({
  stream,
  enabled,
  intervalMs = 3000,
}: UseEmotionDetectionProps) => {
  const [emotion, setEmotion] = useState<Emotion>('neutral');
  const [isModelsLoaded, setIsModelsLoaded] = useState(false);
  const faceApiRef = useRef<typeof FaceApiType | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const intervalRef = useRef<number | null>(null);

  // Lazy-load library + models ONLY when emotion detection is explicitly opted in and enabled
  useEffect(() => {
    if (!enabled || isModelsLoaded) return;
    let cancelled = false;
    const loadModels = async () => {
      try {
        const faceapi = await import('@vladmandic/face-api');
        faceApiRef.current = faceapi;
        const MODEL_URL = 'https://justadudewhohacks.github.io/face-api.js/models';
        await Promise.all([
          faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
          faceapi.nets.faceExpressionNet.loadFromUri(MODEL_URL)
        ]);
        if (!cancelled) setIsModelsLoaded(true);
      } catch {
        if (import.meta.env.DEV) {
          console.warn('Emotion models unavailable.');
        }
      }
    };
    loadModels();
    return () => { cancelled = true; };
  }, [enabled, isModelsLoaded]);

  useEffect(() => {
    const faceapi = faceApiRef.current;
    if (!enabled || !isModelsLoaded || !faceapi || !stream || stream.getVideoTracks().length === 0) return;

    if (!videoRef.current) {
      const video = document.createElement('video');
      video.muted = true;
      video.playsInline = true;
      video.srcObject = stream;
      video.play().catch(() => {
        // Deferred stream playback
      });
      videoRef.current = video;
    } else {
      videoRef.current.srcObject = stream;
    }

    const detectEmotion = async () => {
      if (!videoRef.current) return;

      const detections = await faceapi
        .detectSingleFace(videoRef.current, new faceapi.TinyFaceDetectorOptions())
        .withFaceExpressions();

      if (detections) {
        const expressions = detections.expressions;
        const dominantEmotion = Object.keys(expressions).reduce((a, b) =>
          expressions[a as keyof FaceApiType.FaceExpressions] > expressions[b as keyof FaceApiType.FaceExpressions] ? a : b
        ) as Emotion;

        setEmotion(dominantEmotion);
      }
    };

    intervalRef.current = window.setInterval(detectEmotion, intervalMs);

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
      if (videoRef.current) videoRef.current.srcObject = null;
    };
  }, [stream, enabled, isModelsLoaded, intervalMs]);

  return { emotion, isModelsLoaded };
};
