import { getAttentionBand, summarizeTimelineBuckets } from './telemetryBands.ts';

function assert(condition: boolean, msg: string) {
  if (!condition) throw new Error(`Assertion failed: ${msg}`);
}

console.log('=== RUNNING TELEMETRY BANDS & ANALYTICS HELPERS TESTS ===');

assert(getAttentionBand(undefined).key === 'paused', 'undefined -> paused');
assert(getAttentionBand(Number.NaN).label === 'Telemetry paused', 'NaN -> Telemetry paused');
assert(getAttentionBand(88).key === 'attentive', '88 -> attentive');
assert(getAttentionBand(70).shortLabel === 'Attentive band', '70 -> Attentive band');
assert(getAttentionBand(55).key === 'drifting', '55 -> drifting');
assert(getAttentionBand(45).shortLabel === 'Mixed band', '45 -> Mixed band');
assert(getAttentionBand(20).key === 'away', '20 -> away');
assert(getAttentionBand(20).tone === 'danger', '20 -> danger tone');
console.log('  ✓ getAttentionBand maps scores and paused state cleanly without numeric ranking');

const timeline = [
  { bucket: '2026-12-10T10:00:00Z', avg_score: 82.4, min_score: 64, max_score: 96, sample_count: 14 },
  { bucket: '2026-12-10T10:00:30Z', avg_score: 52.1, min_score: 40, max_score: 72, sample_count: 11 },
  { bucket: '2026-12-10T10:01:00Z', avg_score: 38.0, min_score: 28, max_score: 49, sample_count: 9 },
];

const summary = summarizeTimelineBuckets(timeline);
assert(summary.totalIntervals === 3, 'totalIntervals === 3');
assert(summary.totalSamples === 34, 'totalSamples === 34');
assert(summary.overallBand.key === 'drifting', 'overall average -> drifting');
assert(summary.bars[0].heightPct === 82, 'first bar heightPct === 82');
assert(summary.bars[0].band.key === 'attentive', 'first bar -> attentive');
assert(summary.bars[2].band.key === 'away', 'third bar -> away');
console.log('  ✓ summarizeTimelineBuckets builds accessible band summaries and clamped chart heights');

const empty = summarizeTimelineBuckets([]);
assert(empty.totalIntervals === 0, 'empty totalIntervals === 0');
assert(empty.overallBand.key === 'paused', 'empty overallBand === paused');
console.log('Telemetry bands test suite: 3/3 passed.');
