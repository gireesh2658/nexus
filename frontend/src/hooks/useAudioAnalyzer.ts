import { useEffect, useRef, useState } from 'react';
import {
  calculateRms,
  computeNoiseFloor,
  isSpeakingThreshold,
  calculateRmsAndSpeaking,
} from '../utils/audioMath';

export {
  calculateRms,
  computeNoiseFloor,
  isSpeakingThreshold,
  calculateRmsAndSpeaking,
};

interface UseAudioAnalyzerProps {
  stream: MediaStream | null;
  fftSize?: number;
  smoothingTimeConstant?: number;
}

/**
 * Ultra Promax Audio Analyzer Hook
 * Uses time-domain RMS data (analyser.fftSize), dynamic sliding noise floor tracking (recent 30 frames),
 * and 2.5x thresholding with hangover debounce.
 */
export const useAudioAnalyzer = ({
  stream,
  fftSize = 256,
  smoothingTimeConstant = 0.4,
}: UseAudioAnalyzerProps) => {
  const [volume, setVolume] = useState(0);
  const [isSpeaking, setIsSpeaking] = useState(false);
  
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const intervalRef = useRef<number | null>(null);

  // Dynamic tracking
  const rmsHistoryRef = useRef<number[]>([]);
  const speakingDurationMsRef = useRef<number>(0);
  const hangoverRef = useRef<number>(0);

  useEffect(() => {
    if (!stream || stream.getAudioTracks().length === 0) return;

    const audioContext = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof window.AudioContext }).webkitAudioContext)();
    audioContextRef.current = audioContext;

    const analyser = audioContext.createAnalyser();
    analyser.fftSize = fftSize;
    analyser.smoothingTimeConstant = smoothingTimeConstant;
    analyserRef.current = analyser;

    const source = audioContext.createMediaStreamSource(stream);
    source.connect(analyser);
    sourceRef.current = source;

    // Buffer size must be analyser.fftSize, not frequencyBinCount
    const dataArray = new Uint8Array(analyser.fftSize);

    const updateVolume = () => {
      analyser.getByteTimeDomainData(dataArray);

      const { rms, isSpeaking: speakingNow, hangoverCounter } = calculateRmsAndSpeaking(
        dataArray,
        rmsHistoryRef.current,
        hangoverRef.current
      );
      hangoverRef.current = hangoverCounter;

      const normalizedVolume = Math.min(100, Math.max(0, rms * 100));
      setVolume(normalizedVolume);

      // Track recent 30 frames for dynamic noise floor
      rmsHistoryRef.current.push(rms);
      if (rmsHistoryRef.current.length > 30) {
        rmsHistoryRef.current.shift();
      }

      setIsSpeaking(speakingNow);

      if (speakingNow) {
        speakingDurationMsRef.current += 100;
      }
    };

    // Exactly 100ms interval mapping
    intervalRef.current = window.setInterval(updateVolume, 100);

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
      if (sourceRef.current) sourceRef.current.disconnect();
      if (audioContextRef.current) audioContextRef.current.close();
    };
  }, [stream, fftSize, smoothingTimeConstant]);

  return { volume, isSpeaking, speakingDurationMs: speakingDurationMsRef.current };
};
