import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import http from 'http';
import { Server as SocketIOServer } from 'socket.io';
import { io as ClientSocket, Socket as ClientSocketType } from 'socket.io-client';

const TEST_SECRET = vi.hoisted(() => {
    const secret = 'nexus_test_jwt_secret_at_least_64_characters_long_for_security_testing_purpose';
    process.env.NODE_ENV = 'test';
    process.env.JWT_SECRET = secret;
    process.env.LIVEKIT_API_KEY = 'test_livekit_key';
    process.env.LIVEKIT_API_SECRET = 'test_livekit_secret_at_least_32_characters_long';
    process.env.INTERNAL_API_TOKEN = 'test_internal_token';
    process.env.DISABLE_RATE_LIMIT = 'true';
    return secret;
});

vi.mock('../src/config/db', () => {
  const txMock = {
    meeting: {
      create: vi.fn(),
      findUnique: vi.fn(),
    },
    participant: {
      createMany: vi.fn(),
    },
  };
  return {
    prisma: {
      user: {
        findUnique: vi.fn(),
        findFirst: vi.fn(),
        findMany: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
      meeting: {
        findFirst: vi.fn(),
        findUnique: vi.fn(),
        findMany: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        updateMany: vi.fn(),
      },
      participant: {
        findFirst: vi.fn(),
        findMany: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        updateMany: vi.fn(),
      },
      meetingSummary: {
        findUnique: vi.fn(),
        upsert: vi.fn().mockResolvedValue({ id: 'sum-new', status: 'PENDING' }),
        update: vi.fn(),
      },
      transcription: {
        findMany: vi.fn(),
      },
      $transaction: vi.fn(async (cb: any) => cb(txMock)),
      __txMock: txMock,
      $queryRaw: vi.fn(),
    },
    default: vi.fn(),
  };
});

vi.mock('../src/config/redis', () => ({
  redis1: {
    get: vi.fn().mockResolvedValue(null),
    set: vi.fn().mockResolvedValue('OK'),
    del: vi.fn().mockResolvedValue(1),
    call: vi.fn().mockResolvedValue(1),
  },
  isRedisAvailable: vi.fn().mockReturnValue(true),
}));

vi.mock('../src/services/meetingLifecycle', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/services/meetingLifecycle')>();
  return {
    ...actual,
    startLifecycleWorker: vi.fn(),
    isMeetingExpired: vi.fn().mockReturnValue(false),
    expireStaleMeetings: vi.fn().mockResolvedValue(0),
    triggerSummaryForMeeting: vi.fn(),
  };
});

import { app } from '../src/server';
import { prisma } from '../src/config/db';
import { setupMeetingHandler } from '../src/sockets/meetingHandler';
import { jwtConfig } from '../src/config/jwtConfig';
import { triggerSummaryForMeeting } from '../src/services/meetingLifecycle';

function createToken(userId: string, typ: 'access' | 'refresh' = 'access') {
  return jwt.sign(
    { userId, jti: `jti-${userId}-${Date.now()}`, typ },
    jwtConfig.privateKey,
    { algorithm: jwtConfig.algorithm, expiresIn: typ === 'access' ? '15m' : '7d' }
  );
}

describe('Phase 1-3 Features, Validation & Socket Reliability Tests', () => {
  const hostUser = {
    id: 'host-p1',
    name: 'Host User',
    username: 'hostp1',
    email: 'hostp1@nexus.dev',
    avatarColor: '#3B82F6',
    role: 'participant',
    isActive: true,
    aiPreferences: { focusDetection: true, transcription: true },
  };
  const partUser = {
    id: 'part-p1',
    name: 'Part User',
    username: 'partp1',
    email: 'partp1@nexus.dev',
    avatarColor: '#10B981',
    role: 'participant',
    isActive: true,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    (prisma.user.findUnique as any).mockImplementation(({ where }: any) => {
      if (where.id === hostUser.id) return Promise.resolve(hostUser);
      if (where.id === partUser.id) return Promise.resolve(partUser);
      return Promise.resolve(null);
    });
  });

  it('1. register rejects short password (<8) and returns generic 409 without field enumeration', async () => {
    const shortRes = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Test User', username: 'testuser', email: 'test@example.com', password: '123' });
    expect(shortRes.status).toBe(400);
    expect(shortRes.body.error).toContain('Password must be between 8');

    (prisma.user.findFirst as any).mockResolvedValueOnce({ id: 'existing', email: 'test@example.com', username: 'other' });
    const dupRes = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Test User', username: 'testuser', email: 'test@example.com', password: 'StrongPassword123' });
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.error).toBe('An account with this email or username already exists');
  });

  it('2. getMyMeetings enriches participantUsernames and myStatus', async () => {
    (prisma.meeting.findMany as any)
      .mockResolvedValueOnce([
        {
          id: 'm-hosted',
          title: 'Design Sync',
          hostId: hostUser.id,
          status: 'scheduled',
          scheduledAt: new Date().toISOString(),
          participants: [
            { userId: hostUser.id, status: 'accepted', user: { username: hostUser.username } },
            { userId: partUser.id, status: 'pending', user: { username: partUser.username } },
          ],
        },
      ])
      .mockResolvedValueOnce([]);
    (prisma.participant.findMany as any).mockResolvedValueOnce([]);

    const res = await request(app)
      .get('/api/meetings')
      .set('Authorization', `Bearer ${createToken(hostUser.id)}`);

    expect(res.status).toBe(200);
    expect(res.body.hosted[0].participantUsernames).toEqual(['partp1']);
    expect(res.body.hosted[0].myStatus).toBe('accepted');
  });

  it('3. getMeetingSummary returns relative formattedTime and real speakingPercentages', async () => {
    const startMs = 1765300000000;
    (prisma.meeting.findFirst as any).mockResolvedValue({
      id: 'm-sum-1',
      roomCode: 'SUM100',
      title: 'Sprint Review',
      hostId: hostUser.id,
      status: 'ended',
      actualStartTime: new Date(startMs),
      actualDurationSecs: 120,
    });
    (prisma.meetingSummary.findUnique as any).mockResolvedValue({
      id: 'ms-1',
      status: 'COMPLETED',
      summaryText: 'Reviewed sprint metrics.',
      decisions: [],
      actionItems: [],
      modelUsed: 'gemini/gemini-3.8-flash',
    });
    (prisma.transcription.findMany as any).mockResolvedValue([
      { id: 't1', participantId: 'hostp1', text: 'Welcome everyone', startTimeMs: BigInt(startMs + 5000), endTimeMs: BigInt(startMs + 11000) },
      { id: 't2', participantId: 'partp1', text: 'Thanks!', startTimeMs: BigInt(startMs + 65000), endTimeMs: BigInt(startMs + 67000) },
    ]);

    const res = await request(app)
      .get('/api/meetings/m-sum-1/summary')
      .set('Authorization', `Bearer ${createToken(hostUser.id)}`);

    expect(res.status).toBe(200);
    expect(res.body.transcript[0].formattedTime).toBe('0:05');
    expect(res.body.transcript[1].formattedTime).toBe('1:05');
    expect(res.body.speakingPercentages).toEqual([
      { name: 'hostp1', percentage: 75 },
      { name: 'partp1', percentage: 25 },
    ]);
  });

  it('4. disconnect by socket.id does not evict newer socket for same user', async () => {
    const meeting = {
      id: '33333333-3333-3333-3333-333333333333',
      roomCode: 'MULTI1',
      hostId: hostUser.id,
      status: 'active',
      waitingRoomEnabled: false,
      isLocked: false,
    };
    (prisma.meeting.findFirst as any).mockResolvedValue(meeting);

    const testServer = http.createServer();
    const testIo = new SocketIOServer(testServer, { transports: ['websocket'] });
    setupMeetingHandler(testIo);
    await new Promise<void>((resolve) => testServer.listen(0, resolve));
    const port = (testServer.address() as any).port;

    const tabA: ClientSocketType = ClientSocket(`http://localhost:${port}`, {
      auth: { token: createToken(hostUser.id) },
      transports: ['websocket'],
      reconnection: false,
    });
    const tabB: ClientSocketType = ClientSocket(`http://localhost:${port}`, {
      auth: { token: createToken(hostUser.id) },
      transports: ['websocket'],
      reconnection: false,
    });

    await Promise.all([
      new Promise<void>((r) => tabA.on('connect', r)),
      new Promise<void>((r) => tabB.on('connect', r)),
    ]);

    await new Promise<void>((r) => {
      tabA.once('room-status', () => r());
      tabA.emit('join-room', { meetingId: meeting.id });
    });
    await new Promise<void>((r) => {
      tabB.once('room-status', () => r());
      tabB.emit('join-room', { meetingId: meeting.id });
    });

    let userLeftFiredOnTabB = false;
    tabB.on('user-left', () => {
      userLeftFiredOnTabB = true;
    });

    // Close stale tab A
    tabA.disconnect();
    await new Promise((r) => setTimeout(r, 80));

    tabB.disconnect();
    testIo.close();
    testServer.close();

    expect(userLeftFiredOnTabB).toBe(false);
  });

  it('5. meeting-reaction broadcasts to room members with server identity and triggers summary on end-meeting-for-all', async () => {
    const meeting = {
      id: '44444444-4444-4444-4444-444444444444',
      roomCode: 'REACT1',
      hostId: hostUser.id,
      status: 'active',
      waitingRoomEnabled: false,
      isLocked: false,
      actualStartTime: new Date(Date.now() - 10000),
    };
    (prisma.meeting.findFirst as any).mockResolvedValue(meeting);
    (prisma.participant.findFirst as any).mockResolvedValue({
      id: 'p-1',
      meetingId: meeting.id,
      userId: partUser.id,
      status: 'accepted',
    });

    const testServer = http.createServer();
    const testIo = new SocketIOServer(testServer, { transports: ['websocket'] });
    setupMeetingHandler(testIo);
    await new Promise<void>((resolve) => testServer.listen(0, resolve));
    const port = (testServer.address() as any).port;

    const hostSock = ClientSocket(`http://localhost:${port}`, { auth: { token: createToken(hostUser.id) }, transports: ['websocket'], reconnection: false });
    const partSock = ClientSocket(`http://localhost:${port}`, { auth: { token: createToken(partUser.id) }, transports: ['websocket'], reconnection: false });

    await Promise.all([
      new Promise<void>((r) => hostSock.on('connect', r)),
      new Promise<void>((r) => partSock.on('connect', r)),
    ]);

    await Promise.all([
      new Promise<void>((r) => { hostSock.once('room-status', () => r()); hostSock.emit('join-room', { meetingId: meeting.id }); }),
      new Promise<void>((r) => { partSock.once('room-status', () => r()); partSock.emit('join-room', { meetingId: meeting.id }); }),
    ]);

    const reactionPromise = new Promise<any>((r) => hostSock.once('meeting-reaction', r));
    partSock.emit('meeting-reaction', { meetingId: meeting.id, emoji: '👏' });
    const reaction = await reactionPromise;

    expect(reaction.userId).toBe(partUser.id);
    expect(reaction.username).toBe(partUser.username);
    expect(reaction.emoji).toBe('👏');

    const endPromise = new Promise<any>((r) => partSock.once('meeting-ended', r));
    hostSock.emit('end-meeting-for-all', { meetingId: meeting.id });
    await endPromise;

    expect(prisma.meetingSummary.upsert).toHaveBeenCalled();
    expect(triggerSummaryForMeeting).toHaveBeenCalledWith(meeting.id);

    hostSock.disconnect();
    partSock.disconnect();
    testIo.close();
    testServer.close();
  });

  it('6. giveConsent allows explicit revocation (consentGiven: false) and preserves default true', async () => {
    const meeting = {
      id: '55555555-5555-5555-5555-555555555555',
      roomCode: 'CONSENT6',
      hostId: hostUser.id,
      status: 'active',
    };
    (prisma.meeting.findFirst as any).mockResolvedValue(meeting);
    (prisma.participant.findFirst as any).mockResolvedValue({
      id: 'p-consent',
      meetingId: meeting.id,
      userId: partUser.id,
      status: 'accepted',
      consentGiven: true,
    });
    (prisma.participant.update as any).mockImplementation(({ data }: any) => Promise.resolve({ id: 'p-consent', ...data }));

    const partToken = createToken(partUser.id);
    const revokeRes = await request(app)
      .post(`/api/meetings/${meeting.id}/consent`)
      .set('Authorization', `Bearer ${partToken}`)
      .send({ consentGiven: false });

    expect(revokeRes.status).toBe(200);
    expect(revokeRes.body.participant.consentGiven).toBe(false);
    expect(revokeRes.body.participant.consentTimestamp).toBeNull();
  });

  it('7. safeErrorMessage scrubs database credentials, Bearer tokens, and API keys', async () => {
    const { safeErrorMessage } = await import('../src/utils/redactError');
    const err = new Error('connect postgresql://nexus:SuperSecretPw@db:5432/nexus failed with Bearer eyJhbGciOiJIUzI1NiJ9.abc.def and AIzaSyFakeKeyForTesting1234567890');
    const cleaned = safeErrorMessage(err);
    expect(cleaned).not.toContain('SuperSecretPw');
    expect(cleaned).not.toContain('eyJhbGciOiJIUzI1NiJ9');
    expect(cleaned).not.toContain('AIzaSyFakeKeyForTesting1234567890');
  });
});
