export type AttentionBandKey = 'attentive' | 'drifting' | 'away' | 'paused';

export interface AttentionBand {
  key: AttentionBandKey;
  label: string;
  shortLabel: string;
  tone: 'success' | 'warning' | 'danger' | 'neutral';
}

export interface TimelineBucketInput {
  bucket: string;
  avg_score: number;
  min_score: number;
  max_score: number;
  sample_count: number;
}

export interface TimelineBarPoint {
  bucket: string;
  heightPct: number;
  sampleCount: number;
  band: AttentionBand;
}

export interface TimelineSummary {
  totalIntervals: number;
  totalSamples: number;
  overallBand: AttentionBand;
  bars: TimelineBarPoint[];
}

/**
 * Maps numeric focus estimate into coarse qualitative bands so the UI never displays
 * pseudo-precise per-person percentages or competitive rankings.
 */
export function getAttentionBand(score?: number): AttentionBand {
  if (typeof score !== 'number' || Number.isNaN(score)) {
    return {
      key: 'paused',
      label: 'Telemetry paused',
      shortLabel: 'Paused',
      tone: 'neutral',
    };
  }
  if (score >= 70) {
    return {
      key: 'attentive',
      label: 'Attentive · Estimate',
      shortLabel: 'Attentive band',
      tone: 'success',
    };
  }
  if (score >= 45) {
    return {
      key: 'drifting',
      label: 'Drifting · Estimate',
      shortLabel: 'Mixed band',
      tone: 'warning',
    };
  }
  return {
    key: 'away',
    label: 'Away · Estimate',
    shortLabel: 'Low band',
    tone: 'danger',
  };
}

/**
 * Normalizes analytics timeline buckets into bounded chart heights and accessible qualitative bands.
 */
export function summarizeTimelineBuckets(buckets: TimelineBucketInput[]): TimelineSummary {
  if (!Array.isArray(buckets) || buckets.length === 0) {
    return {
      totalIntervals: 0,
      totalSamples: 0,
      overallBand: getAttentionBand(undefined),
      bars: [],
    };
  }

  let totalScore = 0;
  let totalSamples = 0;

  const bars: TimelineBarPoint[] = buckets.map((pt) => {
    const score = Number(pt.avg_score) || 0;
    const samples = Number(pt.sample_count) || 0;
    totalScore += score;
    totalSamples += samples;
    const clampedPct = Math.max(4, Math.min(100, Math.round(score)));
    return {
      bucket: pt.bucket,
      heightPct: clampedPct,
      sampleCount: samples,
      band: getAttentionBand(score),
    };
  });

  const meanScore = totalScore / buckets.length;
  return {
    totalIntervals: buckets.length,
    totalSamples,
    overallBand: getAttentionBand(meanScore),
    bars,
  };
}
