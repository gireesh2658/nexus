import { useEffect, useState, useRef } from 'react';
import { useAudioAnalyzer } from './useAudioAnalyzer';
import { useFaceMesh } from './useFaceMesh';
import { useEmotionDetection, type Emotion } from './useEmotionDetection';
import { computeEngagementScore } from '../utils/focusMath';

interface UseMeetingAIProps {
  stream: MediaStream | null;
  enabled: boolean;
  emotionOptIn?: boolean;
  actualStartTime?: Date | null;
  meetingId?: string;
  token?: string;
  userId?: string;
}

export interface AIEngagementStats {
  focusScore: number;
  emotion: Emotion;
  isSpeaking: boolean;
  engagementScore: number;
  isLookingAway: boolean;
  volume: number;
}

export const useMeetingAI = ({
  stream,
  enabled,
  emotionOptIn = false,
  actualStartTime,
}: UseMeetingAIProps): AIEngagementStats => {
  const { volume, isSpeaking, speakingDurationMs } = useAudioAnalyzer({ stream });
  const { focusScore, isLookingAway } = useFaceMesh({ stream, enabled, isSpeaking });
  const { emotion } = useEmotionDetection({ stream, enabled: enabled && emotionOptIn });

  const [engagementScore, setEngagementScore] = useState(100);
  const engagementEmaRef = useRef(100);

  useEffect(() => {
    if (!enabled) return;

    const computeAndSet = () => {
      const hasCamera = !!(stream && stream.getVideoTracks().some((t) => t.enabled));
      let speakingRatio = 0;
      if (actualStartTime) {
        const totalElapsedMs = Date.now() - new Date(actualStartTime).getTime();
        if (totalElapsedMs > 0) {
          speakingRatio = speakingDurationMs / totalElapsedMs;
        }
      }

      const rawComposite = computeEngagementScore({
        focusScore,
        hasCamera,
        isSpeaking,
        speakingRatio,
      });

      const alpha = 0.35;
      engagementEmaRef.current = (rawComposite * alpha) + (engagementEmaRef.current * (1 - alpha));
      setEngagementScore(Math.round(engagementEmaRef.current));
    };

    computeAndSet();
    const interval = setInterval(computeAndSet, 3000);
    return () => clearInterval(interval);
  }, [focusScore, isSpeaking, speakingDurationMs, enabled, actualStartTime, stream]);

  return {
    focusScore,
    emotion,
    isSpeaking,
    engagementScore,
    isLookingAway,
    volume
  };
};
