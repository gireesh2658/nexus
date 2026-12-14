import {
  parseActionItems,
  sortSpeakingShare,
  formatDebriefMarkdown,
  filterTranscriptLines,
} from './summaryHelpers.ts';

function assert(condition: boolean, msg: string) {
  if (!condition) throw new Error(`Assertion failed: ${msg}`);
}

console.log('=== RUNNING SUMMARY HELPERS TESTS ===');

const rawActions = [
  '{"task":"Ship token migration","owner":"Ananya Rao","deadline":"2026-12-16"}',
  { task: 'Verify Safari audio rate', owner: 'Marcus Chen', deadline: '2026-12-18' },
  'Check non-JSON plain string fallback',
];
const parsed = parseActionItems(rawActions);
assert(parsed.length === 3, 'parsed.length === 3');
assert(parsed[0].owner === 'Ananya Rao', 'parsed[0].owner === Ananya Rao');
assert(parsed[1].task === 'Verify Safari audio rate', 'parsed[1].task matches');
assert(parsed[2].owner === 'Unassigned', 'plain string gets Unassigned owner');
console.log('  ✓ parseActionItems normalizes stringified JSON, objects, and plain strings cleanly');

const originalShares = [
  { name: 'Priya', percentage: 18 },
  { name: 'Ananya', percentage: 51 },
  { name: 'Marcus', percentage: 31 },
];
const sorted = sortSpeakingShare(originalShares);
assert(JSON.stringify(sorted.map((s) => s.name)) === JSON.stringify(['Ananya', 'Marcus', 'Priya']), 'sorted descending');
assert(originalShares[0].name === 'Priya', 'sortSpeakingShare must not mutate input array');
console.log('  ✓ sortSpeakingShare sorts descending without mutating state');

const md = formatDebriefMarkdown({
  title: 'Architecture Review',
  summaryText: 'Latency remained under 140ms.',
  decisions: ['Keep on-device landmarks'],
  actionItems: parsed,
});
assert(md.includes('EXECUTIVE SUMMARY:'), 'includes header');
assert(!/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(md), 'Must not contain emojis');
console.log('  ✓ formatDebriefMarkdown generates clean structured notes');

const transcript = [
  { userName: 'Ananya', text: 'Let us inspect Timescale compression.', formattedTime: '02:14' },
  { userName: 'Marcus', text: 'Retention stays 90 days.', formattedTime: '03:05' },
];
assert(filterTranscriptLines(transcript, 'timescale').length === 1, 'filtered to 1');
assert(filterTranscriptLines(transcript, '  ').length === 2, 'whitespace returns all');
console.log('  ✓ filterTranscriptLines filters case-insensitively');
console.log('Summary helpers test suite: 4/4 passed.');
