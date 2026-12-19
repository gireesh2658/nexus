import { Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { randomBytes } from 'crypto';
import { AuthRequest } from '../middleware/authMiddleware';
import { prisma } from '../config/db';
import { jwtConfig } from '../config/jwtConfig';
import { safeErrorMessage } from '../utils/redactError';
import { redis1, isRedisAvailable } from '../config/redis';

const DEFAULT_AI_PREFERENCES = { focusDetection: true, transcription: true };
const MULTI_TAB_REFRESH_GRACE_MS = 10_000;

const generateAccessToken = (userId: string, jti: string): string => {
  return jwt.sign({ userId, jti, typ: 'access' }, jwtConfig.privateKey, { expiresIn: '15m', algorithm: jwtConfig.algorithm });
};

const generateRefreshTokenPayload = (userId: string, jti: string, sid: string): string => {
  return jwt.sign({ userId, jti, sid, typ: 'refresh' }, jwtConfig.privateKey, { expiresIn: '7d', algorithm: jwtConfig.algorithm });
};

const serializeUser = (user: any) => ({
  id: user.id,
  name: user.name,
  username: user.username,
  email: user.email,
  role: user.role,
  avatarColor: user.avatarColor,
  aiPreferences: (user.aiPreferences && typeof user.aiPreferences === 'object')
    ? { ...DEFAULT_AI_PREFERENCES, ...user.aiPreferences }
    : DEFAULT_AI_PREFERENCES,
});

const cookieOpts = (maxAgeMs: number) => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict' as const,
  maxAge: maxAgeMs,
});

const familyKey = (userId: string, sid?: string) =>
  sid ? `rt_family:${userId}:${sid}` : `rt_family:${userId}`;

export const register = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { name, username, email, password } = req.body;

    if (
      typeof name !== 'string' ||
      typeof username !== 'string' ||
      typeof email !== 'string' ||
      typeof password !== 'string'
    ) {
      res.status(400).json({ error: 'All fields are required and must be valid strings' });
      return;
    }

    const cleanName = name.trim();
    const cleanUsername = username.trim().toLowerCase();
    const cleanEmail = email.trim().toLowerCase();

    if (cleanName.length < 2 || cleanName.length > 80) {
      res.status(400).json({ error: 'Name must be between 2 and 80 characters' });
      return;
    }

    if (!/^[a-z0-9_]{3,30}$/.test(cleanUsername)) {
      res.status(400).json({ error: 'Username must be 3-30 lowercase alphanumeric characters or underscores' });
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      res.status(400).json({ error: 'Invalid email format' });
      return;
    }

    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Password must be between 8 and 128 characters' });
      return;
    }

    const existingUser = await prisma.user.findFirst({
      where: {
        OR: [{ email: cleanEmail }, { username: cleanUsername }]
      }
    });

    if (existingUser) {
      // Generic message prevents account/email enumeration
      res.status(409).json({ error: 'An account with this email or username already exists' });
      return;
    }

    const hashedPassword = await bcrypt.hash(password, 12);
    const avatarColors = ['#1F2427', '#333C40', '#535E63', '#08598F', '#056536', '#785310', '#A3212D'];
    const avatarColor = avatarColors[Math.floor(Math.random() * avatarColors.length)];

    const user = await prisma.user.create({
      data: {
        name: cleanName,
        username: cleanUsername,
        email: cleanEmail,
        password: hashedPassword,
        avatarColor,
        aiPreferences: DEFAULT_AI_PREFERENCES,
      },
    });

    const jti = randomBytes(16).toString('hex');
    const refreshJti = randomBytes(16).toString('hex');
    const sid = randomBytes(16).toString('hex');
    const token = generateAccessToken(user.id, jti);
    const refreshToken = generateRefreshTokenPayload(user.id, refreshJti, sid);

    if (redis1 && isRedisAvailable()) {
      try {
        await redis1.set(
          familyKey(user.id, sid),
          JSON.stringify({ current: refreshToken, prev: null, rotatedAt: 0, used: [] }),
          'EX',
          7 * 24 * 60 * 60
        );
      } catch (err) {
        console.warn('[Auth] Redis set rt_family warning:', safeErrorMessage(err));
      }
    }

    res.cookie('refreshToken', refreshToken, cookieOpts(7 * 24 * 60 * 60 * 1000));
    res.cookie('jwt', token, cookieOpts(15 * 60 * 1000));

    res.status(201).json({
      user: serializeUser(user),
      token
    });
  } catch (error: any) {
    res.status(500).json({ error: 'Registration failed' });
  }
};

export const login = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { email, password } = req.body;

    if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
      res.status(400).json({ error: 'Email and password are required' });
      return;
    }

    const user = await prisma.user.findUnique({ where: { email: email.trim().toLowerCase() } });
    if (!user) {
      res.status(401).json({ error: 'Invalid email or password' });
      return;
    }

    if (!user.isActive) {
      res.status(403).json({ error: 'Account deactivated. Contact admin.' });
      return;
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      res.status(401).json({ error: 'Invalid email or password' });
      return;
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { lastSeen: new Date() }
    });

    const jti = randomBytes(16).toString('hex');
    const refreshJti = randomBytes(16).toString('hex');
    const sid = randomBytes(16).toString('hex');
    const token = generateAccessToken(user.id, jti);
    const refreshToken = generateRefreshTokenPayload(user.id, refreshJti, sid);

    if (redis1 && isRedisAvailable()) {
      try {
        await redis1.set(
          familyKey(user.id, sid),
          JSON.stringify({ current: refreshToken, prev: null, rotatedAt: 0, used: [] }),
          'EX',
          7 * 24 * 60 * 60
        );
      } catch (err) {
        console.warn('[Auth] Redis set rt_family warning:', safeErrorMessage(err));
      }
    }

    res.cookie('refreshToken', refreshToken, cookieOpts(7 * 24 * 60 * 60 * 1000));
    res.cookie('jwt', token, cookieOpts(15 * 60 * 1000));

    res.json({
      user: serializeUser(user),
      token
    });
  } catch (error: any) {
    res.status(500).json({ error: 'Login failed' });
  }
};

export const refresh = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const token = req.cookies.refreshToken;
    if (!token) {
      res.status(401).json({ error: 'No refresh token' });
      return;
    }

    if (!redis1 || !isRedisAvailable()) {
      res.status(503).json({ error: 'Session store unavailable. Cannot verify refresh token.' });
      return;
    }

    const payload = jwt.verify(token, jwtConfig.publicKey, { algorithms: [jwtConfig.algorithm] }) as {
      userId: string;
      jti?: string;
      sid?: string;
      typ?: string;
    };
    if (payload.typ !== 'refresh') {
      res.status(401).json({ error: 'Invalid token type. Refresh token required.' });
      return;
    }
    const key = familyKey(payload.userId, payload.sid);
    const familyData = await redis1.get(key);

    if (!familyData) {
      res.status(401).json({ error: 'Token expired or revoked' });
      return;
    }

    const f = JSON.parse(familyData) as {
      current: string;
      prev?: string | null;
      rotatedAt?: number;
      used: string[];
    };

    // Multi-tab grace window for a just-rotated refresh token
    if (f.prev && f.prev === token && f.rotatedAt && (Date.now() - f.rotatedAt) < MULTI_TAB_REFRESH_GRACE_MS) {
      const graceAccess = generateAccessToken(payload.userId, randomBytes(16).toString('hex'));
      res.cookie('jwt', graceAccess, cookieOpts(15 * 60 * 1000));
      res.json({ token: graceAccess });
      return;
    }

    if (f.used.includes(token)) {
      await redis1.del(key);
      res.status(401).json({ error: 'Refresh token reuse detected. Re-login required.' });
      return;
    }

    if (f.current !== token) {
      res.status(401).json({ error: 'Invalid token' });
      return;
    }

    const sid = payload.sid || randomBytes(16).toString('hex');
    const refreshJti = randomBytes(16).toString('hex');
    const newRefresh = generateRefreshTokenPayload(payload.userId, refreshJti, sid);
    if (f.prev) {
      f.used.push(f.prev);
      if (f.used.length > 5) f.used.shift();
    }
    f.prev = token;
    f.rotatedAt = Date.now();
    f.current = newRefresh;

    await redis1.set(key, JSON.stringify(f), 'EX', 7 * 24 * 60 * 60);

    const jti = randomBytes(16).toString('hex');
    const newAccess = generateAccessToken(payload.userId, jti);

    res.cookie('refreshToken', newRefresh, cookieOpts(7 * 24 * 60 * 60 * 1000));
    res.cookie('jwt', newAccess, cookieOpts(15 * 60 * 1000));

    res.json({ token: newAccess });
  } catch (error) {
    res.status(401).json({ error: 'Invalid refresh token' });
  }
};

export const logout = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const token = req.cookies?.jwt;
    const refreshToken = req.cookies?.refreshToken;
    if (redis1 && isRedisAvailable()) {
      try {
        if (token) {
          const decoded = jwt.decode(token) as { jti?: string; exp?: number };
          if (decoded && decoded.jti && decoded.exp) {
            const remainingTime = decoded.exp - Math.floor(Date.now() / 1000);
            if (remainingTime > 0) {
              await redis1.set(`bl_${decoded.jti}`, '1', 'EX', remainingTime);
            }
          }
        }

        if (refreshToken) {
          const decodedRefresh = jwt.decode(refreshToken) as { userId?: string; sid?: string } | null;
          if (decodedRefresh?.userId) {
            await redis1.del(familyKey(decodedRefresh.userId, decodedRefresh.sid));
          }
        } else if (req.user) {
          await redis1.del(familyKey(req.user.id));
        }
      } catch (err) {
        console.warn('[Auth] Redis logout warning:', safeErrorMessage(err));
      }
    }

    res.clearCookie('jwt');
    res.clearCookie('refreshToken');
    res.json({ message: 'Logged out successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Logout failed' });
  }
};

export const getMe = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.user) { res.status(401).json({ error: 'Not authenticated' }); return; }
  res.json({ user: serializeUser(req.user) });
};

export const updateProfile = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }

    const { name, avatarColor, aiPreferences } = req.body;
    const updates: any = {};
    if (typeof name === 'string' && name.trim().length >= 2 && name.trim().length <= 80) {
      updates.name = name.trim();
    }
    if (typeof avatarColor === 'string' && /^#[0-9A-Fa-f]{6}$/.test(avatarColor)) {
      updates.avatarColor = avatarColor;
    }
    if (aiPreferences && typeof aiPreferences === 'object') {
      const currentPrefs = (req.user.aiPreferences && typeof req.user.aiPreferences === 'object')
        ? req.user.aiPreferences
        : DEFAULT_AI_PREFERENCES;
      updates.aiPreferences = {
        focusDetection: typeof aiPreferences.focusDetection === 'boolean'
          ? aiPreferences.focusDetection
          : (currentPrefs.focusDetection ?? true),
        transcription: typeof aiPreferences.transcription === 'boolean'
          ? aiPreferences.transcription
          : (currentPrefs.transcription ?? true),
      };
    }

    const user = await prisma.user.update({
      where: { id: req.user.id },
      data: updates
    });

    res.json({ user: serializeUser(user) });
  } catch (error: any) {
    res.status(500).json({ error: 'Failed to update profile' });
  }
};

export const searchUsers = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { q } = req.query;
    if (!q || typeof q !== 'string' || q.length < 2) {
      res.status(400).json({ error: 'Search query must be at least 2 characters' });
      return;
    }

    const sanitized = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

    const users = await prisma.user.findMany({
      where: {
        id: { not: req.user?.id },
        isActive: true,
        OR: [
          { username: { contains: sanitized, mode: 'insensitive' } },
          { name: { contains: sanitized, mode: 'insensitive' } },
        ],
      },
      select: { id: true, name: true, username: true, avatarColor: true, role: true },
      take: 20
    });

    res.json({ users });
  } catch (error: any) {
    res.status(500).json({ error: 'Search failed' });
  }
};
