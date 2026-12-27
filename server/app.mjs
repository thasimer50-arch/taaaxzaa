import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  createRateLimiter,
  hashPassword,
  isValidEmail,
  newSessionId,
  newUserId,
  normalizeEmail,
  parseCookies,
  validatePassword,
  verifyPassword
} from './auth.mjs';
import { createStorage } from './storage.mjs';
import { fetchReader, ReaderError } from './reader.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, '..', 'dist');
const COOKIE_NAME = 'fenix_sid';
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const MAX_STATE_BYTES = 2_000_000;
const VERSION = '0.1.0';

export async function createApp(options = {}) {
  const dbPath = options.dbPath || process.env.FENIX_DB || path.resolve(__dirname, '..', 'data', 'fenix.db');
  const storage = await createStorage(dbPath);
  const app = express();

  app.disable('x-powered-by');
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
    next();
  });
  app.use(express.json({ limit: '3mb' }));

  const authLimiter = createRateLimiter({ windowMs: 10 * 60 * 1000, max: 30 });
  const readerLimiter = createRateLimiter({ windowMs: 10 * 60 * 1000, max: 60 });

  function clientIp(req) {
    const fwd = req.headers['x-forwarded-for'];
    if (typeof fwd === 'string' && fwd.length) return fwd.split(',')[0].trim();
    return req.ip || req.socket.remoteAddress || 'unknown';
  }

  function setSessionCookie(req, res, sessionId) {
    const secure = req.secure || String(req.headers['x-forwarded-proto'] || '').includes('https');
    const parts = [
      `${COOKIE_NAME}=${sessionId}`,
      'Path=/',
      'HttpOnly',
      'SameSite=Lax',
      `Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`
    ];
    if (secure) parts.push('Secure');
    res.setHeader('Set-Cookie', parts.join('; '));
  }

  function clearSessionCookie(res) {
    res.setHeader('Set-Cookie', `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
  }

  async function currentUser(req) {
    const cookies = parseCookies(req.headers.cookie);
    const sid = cookies[COOKIE_NAME];
    if (!sid) return null;
    const session = await storage.findSession(sid);
    if (!session) return null;
    const user = await storage.findUserById(session.userId);
    if (!user) return null;
    return { id: user.id, email: user.email, createdAt: user.createdAt, sessionId: sid };
  }

  async function requireUser(req, res, next) {
    try {
      const user = await currentUser(req);
      if (!user) {
        res.status(401).json({ error: 'unauthenticated' });
        return;
      }
      req.user = user;
      next();
    } catch (err) {
      next(err);
    }
  }

  app.get('/api/health', (req, res) => {
    res.json({ ok: true, storage: storage.kind, version: VERSION, time: Date.now() });
  });

  app.post('/api/auth/register', async (req, res, next) => {
    try {
      if (!authLimiter(`register:${clientIp(req)}`)) {
        res.status(429).json({ error: 'rate_limited' });
        return;
      }
      const email = normalizeEmail(req.body?.email);
      const password = req.body?.password;
      if (!isValidEmail(email)) {
        res.status(400).json({ error: 'invalid_email' });
        return;
      }
      if (!validatePassword(password)) {
        res.status(400).json({ error: 'weak_password' });
        return;
      }
      const existing = await storage.findUserByEmail(email);
      if (existing) {
        res.status(409).json({ error: 'email_in_use' });
        return;
      }
      const user = {
        id: newUserId(),
        email,
        passwordHash: hashPassword(password),
        createdAt: Date.now()
      };
      await storage.createUser(user);
      const sessionId = newSessionId();
      await storage.createSession({ id: sessionId, userId: user.id, expiresAt: Date.now() + SESSION_TTL_MS });
      setSessionCookie(req, res, sessionId);
      res.status(201).json({ user: { id: user.id, email: user.email, createdAt: user.createdAt } });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/auth/login', async (req, res, next) => {
    try {
      if (!authLimiter(`login:${clientIp(req)}`)) {
        res.status(429).json({ error: 'rate_limited' });
        return;
      }
      const email = normalizeEmail(req.body?.email);
      const password = req.body?.password;
      const user = isValidEmail(email) ? await storage.findUserByEmail(email) : null;
      if (!user || !validatePassword(password) || !verifyPassword(password, user.passwordHash)) {
        res.status(401).json({ error: 'invalid_credentials' });
        return;
      }
      const sessionId = newSessionId();
      await storage.createSession({ id: sessionId, userId: user.id, expiresAt: Date.now() + SESSION_TTL_MS });
      setSessionCookie(req, res, sessionId);
      res.json({ user: { id: user.id, email: user.email, createdAt: user.createdAt } });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/auth/logout', async (req, res, next) => {
    try {
      const cookies = parseCookies(req.headers.cookie);
      if (cookies[COOKIE_NAME]) await storage.deleteSession(cookies[COOKIE_NAME]);
      clearSessionCookie(res);
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/auth/me', async (req, res, next) => {
    try {
      const user = await currentUser(req);
      if (!user) {
        res.status(401).json({ error: 'unauthenticated' });
        return;
      }
      res.json({ user: { id: user.id, email: user.email, createdAt: user.createdAt } });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/state', requireUser, async (req, res, next) => {
    try {
      const record = await storage.getState(req.user.id);
      res.json({
        state: record?.state ?? null,
        revision: record?.revision ?? 0,
        updatedAt: record?.updatedAt ?? null
      });
    } catch (err) {
      next(err);
    }
  });

  app.put('/api/state', requireUser, async (req, res, next) => {
    try {
      const state = req.body?.state;
      if (!state || typeof state !== 'object' || Array.isArray(state)) {
        res.status(400).json({ error: 'invalid_state' });
        return;
      }
      const serialized = JSON.stringify(state);
      if (serialized.length > MAX_STATE_BYTES) {
        res.status(413).json({ error: 'state_too_large', limit: MAX_STATE_BYTES });
        return;
      }
      const previous = await storage.getState(req.user.id);
      const revision = (previous?.revision ?? 0) + 1;
      const updatedAt = Date.now();
      await storage.putState(req.user.id, state, revision, updatedAt);
      res.json({ revision, updatedAt });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/reader', async (req, res, next) => {
    try {
      if (!readerLimiter(clientIp(req))) {
        res.status(429).json({ error: 'rate_limited' });
        return;
      }
      const url = typeof req.query.url === 'string' ? req.query.url : '';
      const result = await fetchReader(url);
      res.json(result);
    } catch (err) {
      if (err instanceof ReaderError) {
        res.status(err.status).json({ error: err.code });
        return;
      }
      next(err);
    }
  });

  app.use('/api', (req, res) => {
    res.status(404).json({ error: 'not_found' });
  });

  if (fs.existsSync(DIST_DIR)) {
    app.use(
      express.static(DIST_DIR, {
        index: false,
        setHeaders(res, filePath) {
          if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          } else if (filePath.endsWith('sw.js')) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        }
      })
    );
    app.use((req, res, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') return next();
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(DIST_DIR, 'index.html'));
    });
  }

  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    if (err?.type === 'entity.too.large') {
      res.status(413).json({ error: 'payload_too_large' });
      return;
    }
    if (err?.type === 'entity.parse.failed') {
      res.status(400).json({ error: 'invalid_json' });
      return;
    }
    console.error('[fenix] erro no servidor:', err?.message || err);
    res.status(500).json({ error: 'server_error' });
  });

  return { app, storage };
}
