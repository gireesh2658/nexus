import {
  partitionUpcomingMeetings,
  resolveMediaPermissionStatus,
  formatRelativeCountdown,
} from './scheduleHelpers.ts';
import type { Meeting } from '../types/index.ts';

function assert(condition: boolean, msg: string) {
  if (!condition) throw new Error(`Assertion failed: ${msg}`);
}

console.log('=== RUNNING SCHEDULE & PERMISSION HELPERS TESTS ===');

const nowMs = Date.UTC(2026, 11, 14, 14, 0, 0);
const makeMeeting = (id: string, offsetMinutes: number, status: Meeting['status'] = 'scheduled'): Meeting => ({
  id,
  roomCode: `RM-${id}`,
  title: `Meeting ${id}`,
  hostId: 'h1',
  scheduledAt: new Date(nowMs + offsetMinutes * 60_000).toISOString(),
  scheduledDurationMins: 45,
  status,
  analyticsEnabled: true,
  moderationEnabled: true,
  waitingRoomEnabled: false,
  createdAt: new Date(nowMs - 3600_000).toISOString(),
});

const meetings: Meeting[] = [
  makeMeeting('far', 180, 'scheduled'),
  makeMeeting('soon', 12, 'scheduled'),
  makeMeeting('ended', -120, 'ended'),
  makeMeeting('live', -5, 'active'),
];

const partitioned = partitionUpcomingMeetings(meetings, nowMs);
assert(partitioned.spotlight?.id === 'live', 'Active meeting takes spotlight precedence');
assert(JSON.stringify(partitioned.queue.map((m) => m.id)) === JSON.stringify(['soon', 'far']), 'Queue sorted');
console.log('  ✓ partitionUpcomingMeetings separates active spotlight and excludes terminal meetings');

const noActive = partitionUpcomingMeetings([makeMeeting('soon', 20), makeMeeting('later', 120)], nowMs);
assert(noActive.spotlight?.id === 'soon', 'Session starting within 30m takes spotlight when none active');
assert(JSON.stringify(noActive.queue.map((m) => m.id)) === JSON.stringify(['later']), 'Later queued');
console.log('  ✓ partitionUpcomingMeetings promotes imminent (<30m) meeting to spotlight');

assert(formatRelativeCountdown(nowMs + 12 * 60_000, nowMs) === 'Starts in 12m', '12m countdown');
assert(formatRelativeCountdown(nowMs + 135 * 60_000, nowMs) === 'Starts in 2h 15m', '2h 15m countdown');
assert(formatRelativeCountdown(nowMs - 5 * 60_000, nowMs) === 'Started', 'Started countdown');
console.log('  ✓ formatRelativeCountdown produces concise tabular countdowns');

(async () => {
  const unsupported = await resolveMediaPermissionStatus(undefined);
  assert(unsupported === 'unknown', 'unsupported -> unknown');

  const throwingApi = {
    query: async () => {
      throw new TypeError('Unsupported permission descriptor');
    },
  };
  assert((await resolveMediaPermissionStatus(throwingApi)) === 'unknown', 'throwing -> unknown');

  const grantedApi = {
    query: async () => ({ state: 'granted' as PermissionState }),
  };
  assert((await resolveMediaPermissionStatus(grantedApi)) === 'granted', 'granted -> granted');

  const mixedApi = {
    query: async ({ name }: { name: string }) => ({
      state: (name === 'camera' ? 'granted' : 'denied') as PermissionState,
    }),
  };
  assert((await resolveMediaPermissionStatus(mixedApi)) === 'denied', 'mixed -> denied');
  console.log('  ✓ resolveMediaPermissionStatus falls back to "unknown" when Permissions API throws or is unsupported');
  console.log('Schedule & permission helpers test suite: 4/4 passed.');
})();
