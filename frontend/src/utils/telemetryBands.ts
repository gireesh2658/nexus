export type AttentionBandKey = 'attentive' | 'drifting' | 'away' | 'paused';

export interface AttentionBand {
  key: AttentionBandKey;
  label: string;
  shortLabel: string;
  tone: 'success' | 'warning' | 'danger' | 'neutral';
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
