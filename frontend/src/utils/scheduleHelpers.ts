import type { Meeting } from '../types/index.ts';

export type MediaPermissionStatus = 'granted' | 'denied' | 'prompt' | 'unknown';

export interface PermissionsQueryLike {
  query: (descriptor: { name: string }) => Promise<{ state: PermissionState }>;
}

/**
 * Queries camera & microphone permission states safely.
 * Returns 'unknown' when the Permissions API is missing or rejects for camera/microphone descriptors.
 */
export async function resolveMediaPermissionStatus(
  permissionsApi: PermissionsQueryLike | undefined = typeof navigator !== 'undefined'
    ? (navigator.permissions as unknown as PermissionsQueryLike | undefined)
    : undefined
): Promise<MediaPermissionStatus> {
  if (!permissionsApi || typeof permissionsApi.query !== 'function') {
    return 'unknown';
  }
  try {
    const [cam, mic] = await Promise.all([
      permissionsApi.query({ name: 'camera' }),
      permissionsApi.query({ name: 'microphone' }),
    ]);
    if (cam.state === 'denied' || mic.state === 'denied') return 'denied';
    if (cam.state === 'granted' && mic.state === 'granted') return 'granted';
    if (cam.state === 'prompt' || mic.state === 'prompt') return 'prompt';
    return 'unknown';
  } catch {
    return 'unknown';
  }
}

export interface PartitionedSchedule {
  spotlight: Meeting | null;
  queue: Meeting[];
}

/**
 * Separates non-terminal meetings chronologically: promotes an active meeting or one
 * starting within 30 minutes into the spotlight slot, with remaining items queued cleanly.
 */
export function partitionUpcomingMeetings(
  meetings: Meeting[],
  nowMs: number = Date.now()
): PartitionedSchedule {
  const activeOrScheduled = meetings
    .filter((m) => m.status !== 'ended' && m.status !== 'expired' && m.status !== 'cancelled')
    .sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime());

  if (activeOrScheduled.length === 0) {
    return { spotlight: null, queue: [] };
  }

  const liveMeeting = activeOrScheduled.find((m) => m.status === 'active');
  if (liveMeeting) {
    return {
      spotlight: liveMeeting,
      queue: activeOrScheduled.filter((m) => m.id !== liveMeeting.id),
    };
  }

  const first = activeOrScheduled[0];
  const diffMins = (new Date(first.scheduledAt).getTime() - nowMs) / 60_000;
  if (diffMins <= 30) {
    return {
      spotlight: first,
      queue: activeOrScheduled.slice(1),
    };
  }

  return { spotlight: null, queue: activeOrScheduled };
}

/** Formats concise relative start time in tabular notation. */
export function formatRelativeCountdown(targetMs: number, nowMs: number = Date.now()): string {
  const diffMins = Math.round((targetMs - nowMs) / 60_000);
  if (diffMins <= 0) return 'Started';
  if (diffMins < 60) return `Starts in ${diffMins}m`;
  const hrs = Math.floor(diffMins / 60);
  const mins = diffMins % 60;
  return mins > 0 ? `Starts in ${hrs}h ${mins}m` : `Starts in ${hrs}h`;
}
