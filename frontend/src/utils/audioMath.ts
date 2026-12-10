/**
 * Pure audio math functions for time-domain RMS calculation, noise floor tracking,
 * and speaking detection.
 * Free of browser DOM or React dependencies so it can be tested in pure Node.js environments.
 */

/**
 * Pure calculation of RMS from time-domain audio samples centered at 128.
 * normalized = (sample - 128) / 128; sum(normalized^2) / N; sqrt
 */
export function calculateRms(dataArray: Uint8Array): number {
  if (dataArray.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < dataArray.length; i++) {
    const normalized = (dataArray[i] - 128) / 128;
    sum += normalized * normalized;
  }
  return Math.sqrt(sum / dataArray.length);
}

/**
 * Noise floor = max(min(recent 30 frames), 0.01)
 */
export function computeNoiseFloor(recentRmsHistory: number[]): number {
  if (recentRmsHistory.length === 0) return 0.01;
  const recent30 = recentRmsHistory.slice(-30);
  const minRecent = Math.min(...recent30);
  return Math.max(minRecent, 0.01);
}

/**
 * Threshold check: isSpeaking = rms > noise_floor * 2.5
 */
export function isSpeakingThreshold(rms: number, noiseFloor: number): boolean {
  return rms > noiseFloor * 2.5;
}

/**
 * Pure calculation of RMS, noise floor, and speaking status with hangover/debounce.
 */
export function calculateRmsAndSpeaking(
  dataArray: Uint8Array,
  recentRmsHistory: number[] = [],
  hangoverCounter: number = 0
): {
  rms: number;
  noiseFloor: number;
  isSpeaking: boolean;
  hangoverCounter: number;
} {
  const rms = calculateRms(dataArray);
  const noiseFloor = computeNoiseFloor(recentRmsHistory);
  const rawSpeaking = isSpeakingThreshold(rms, noiseFloor);

  let newHangover = hangoverCounter;
  let speaking = false;

  if (rawSpeaking) {
    speaking = true;
    newHangover = 3; // hangover debounce frames
  } else if (newHangover > 0) {
    speaking = true;
    newHangover -= 1;
  }

  return {
    rms,
    noiseFloor,
    isSpeaking: speaking,
    hangoverCounter: newHangover,
  };
}
