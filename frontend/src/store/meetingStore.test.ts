import { useMeetingStore } from './meetingStore.ts';

function assert(condition: boolean, msg: string) {
  if (!condition) throw new Error(`Assertion failed: ${msg}`);
}

console.log('=== RUNNING MEETING STORE CHAT PERSISTENCE TESTS ===');

useMeetingStore.getState().clearMeeting();

// Simulate chat message arriving while Chat drawer is closed (handled by SocketListener)
const msg1 = {
  id: 'm-1',
  senderId: 'user-host',
  senderName: 'Ananya Host QA',
  text: 'Telemetry check message',
  timestamp: '2026-12-14T14:00:00.000Z',
};

useMeetingStore.getState().appendChatMessage(msg1);
assert(useMeetingStore.getState().chatMessages.length === 1, 'Chat message stored even before drawer mounts');

// Duplicate delivery with same id must not duplicate rows
useMeetingStore.getState().appendChatMessage(msg1);
assert(useMeetingStore.getState().chatMessages.length === 1, 'Duplicate message id ignored');

// Leaving/clearing meeting resets chat messages cleanly
useMeetingStore.getState().clearMeeting();
assert(useMeetingStore.getState().chatMessages.length === 0, 'clearMeeting resets chatMessages');

console.log('Meeting store chat persistence test suite: 3/3 passed.');
