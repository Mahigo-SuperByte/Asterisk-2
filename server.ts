import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';

interface StoredUser {
  id: string;
  username: string;
  displayName: string;
  passwordSalt: string;
  passwordHash: string;
  coins: number;
  highScore: number;
  setupCompleted: boolean;
  createdAt: string;
  updatedAt: string;
  branding: Record<string, unknown>;
  asty: Record<string, unknown>;
  preferences: Record<string, unknown>;
  channels: unknown[];
  ownedEshopIds: string[];
  installedAsters: unknown[];
  notes: unknown[];
}

interface StoredSession {
  tokenHash: string;
  userId: string;
  expiresAt: number;
}

interface DatabaseSchema {
  users: StoredUser[];
  sessions: StoredSession[];
}

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'asterisk-db.json');
const SESSION_COOKIE = 'asterisk_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30;

const ESHOP_PRICE_TABLE = new Map<string, number>([
  ['tangy-snake', 200],
  ['orbit-dodge', 250],
  ['mosambi-synth', 300],
  ['pomodoro-press', 150],
  ['habit-grove', 0],
  ['contrast-lab', 120],
  ['unit-converter', 0],
]);

function ensureDb(): DatabaseSchema {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(DB_FILE)) {
    const empty: DatabaseSchema = { users: [], sessions: [] };
    fs.writeFileSync(DB_FILE, JSON.stringify(empty, null, 2), 'utf8');
    return empty;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
    };
  } catch {
    return { users: [], sessions: [] };
  }
}

function saveDb(db: DatabaseSchema): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
}

function hashPassword(password: string, salt?: string): { salt: string; hash: string } {
  const actualSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, actualSalt, 64).toString('hex');
  return { salt: actualSalt, hash: derived };
}

function verifyPassword(password: string, salt: string, storedHash: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(storedHash, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function sanitizeUser(user: StoredUser) {
  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    coins: user.coins,
    highScore: user.highScore,
    setupCompleted: user.setupCompleted,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
    branding: user.branding,
    asty: user.asty,
    preferences: user.preferences,
    channels: user.channels,
    ownedEshopIds: user.ownedEshopIds,
    installedAsters: user.installedAsters,
    notes: user.notes,
  };
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

function setSessionCookie(res: Response, token: string): void {
  const maxAgeSec = Math.floor(SESSION_TTL_MS / 1000);
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=${maxAgeSec}`,
  );
}

function clearSessionCookie(res: Response): void {
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=0`,
  );
}

function extractToken(req: Request): { token: string | null; viaCookie: boolean } {
  const auth = req.headers.authorization;
  if (typeof auth === 'string' && auth.startsWith('Bearer ')) {
    const t = auth.slice(7).trim();
    if (t) return { token: t, viaCookie: false };
  }
  const cookies = parseCookies(req.headers.cookie);
  if (cookies[SESSION_COOKIE]) {
    return { token: cookies[SESSION_COOKIE], viaCookie: true };
  }
  return { token: null, viaCookie: false };
}

function isOriginAllowed(req: Request): boolean {
  const origin = req.headers.origin;
  if (!origin) return true;
  const host = (req.headers['x-forwarded-host'] as string | undefined) || req.headers.host;
  if (!host) return false;
  try {
    const parsedOrigin = new URL(origin);
    return parsedOrigin.host === host;
  } catch {
    return false;
  }
}

interface AuthedRequest extends Request {
  user?: StoredUser;
  db?: DatabaseSchema;
  tokenHash?: string;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const { token, viaCookie } = extractToken(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  if (viaCookie && !['GET', 'HEAD', 'OPTIONS'].includes(req.method) && !isOriginAllowed(req)) {
    res.status(403).json({ error: 'Invalid request origin.' });
    return;
  }

  const db = ensureDb();
  const now = Date.now();
  db.sessions = db.sessions.filter((s) => s.expiresAt > now);

  const tokenHash = hashToken(token);
  const session = db.sessions.find((s) => s.tokenHash === tokenHash);
  if (!session) {
    res.status(401).json({ error: 'Session expired. Please sign in again.' });
    return;
  }

  const user = db.users.find((u) => u.id === session.userId);
  if (!user) {
    res.status(401).json({ error: 'Account not found.' });
    return;
  }

  req.user = user;
  req.db = db;
  req.tokenHash = tokenHash;
  next();
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '4mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', os: 'Asterisk 2: Citrus' });
  });

  app.get('/api/auth/accounts', (_req, res) => {
    const db = ensureDb();
    const list = db.users.map((u) => ({
      id: u.id,
      username: u.username,
      displayName: u.displayName,
      asty: u.asty,
      updatedAt: u.updatedAt,
    }));
    res.json({ accounts: list });
  });

  app.post('/api/auth/register', (req, res) => {
    const body = req.body as {
      username?: string;
      displayName?: string;
      password?: string;
      defaults?: {
        branding?: Record<string, unknown>;
        asty?: Record<string, unknown>;
        preferences?: Record<string, unknown>;
        channels?: unknown[];
        notes?: unknown[];
      };
    };

    const username = String(body.username || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_.-]/g, '')
      .slice(0, 28);
    const displayName = String(body.displayName || '').trim().slice(0, 40);
    const password = String(body.password || '');

    if (username.length < 3) {
      res.status(400).json({ error: 'Username must be at least 3 characters (letters, numbers, _, ., -).' });
      return;
    }
    if (displayName.length < 1) {
      res.status(400).json({ error: 'Please enter a display name.' });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters.' });
      return;
    }

    const db = ensureDb();
    if (db.users.some((u) => u.username === username)) {
      res.status(409).json({ error: 'That username is already taken.' });
      return;
    }

    const now = new Date().toISOString();
    const { salt, hash } = hashPassword(password);
    const newUser: StoredUser = {
      id: crypto.randomUUID(),
      username,
      displayName,
      passwordSalt: salt,
      passwordHash: hash,
      coins: 1500,
      highScore: 0,
      setupCompleted: false,
      createdAt: now,
      updatedAt: now,
      branding: body.defaults?.branding || {
        handle: `@${username}`,
        bio: 'Building & playing inside Asterisk 2: Citrus.',
        website: '',
        location: 'Citrus OS',
        role: 'Creator',
        favoriteCitrus: 'Orange',
      },
      asty: body.defaults?.asty || {},
      preferences: body.defaults?.preferences || {},
      channels: Array.isArray(body.defaults?.channels) ? body.defaults.channels : [],
      ownedEshopIds: [],
      installedAsters: [],
      notes: Array.isArray(body.defaults?.notes) ? body.defaults.notes : [],
    };

    const token = crypto.randomBytes(32).toString('hex');
    db.users.push(newUser);
    db.sessions.push({
      tokenHash: hashToken(token),
      userId: newUser.id,
      expiresAt: Date.now() + SESSION_TTL_MS,
    });
    saveDb(db);
    setSessionCookie(res, token);
    res.status(201).json({ token, user: sanitizeUser(newUser) });
  });

  app.post('/api/auth/login', (req, res) => {
    const body = req.body as { username?: string; password?: string };
    const username = String(body.username || '').trim().toLowerCase();
    const password = String(body.password || '');

    if (!username || !password) {
      res.status(400).json({ error: 'Username and password are required.' });
      return;
    }

    const db = ensureDb();
    const user = db.users.find((u) => u.username === username);
    if (!user || !verifyPassword(password, user.passwordSalt, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid username or password.' });
      return;
    }

    const token = crypto.randomBytes(32).toString('hex');
    db.sessions = db.sessions.filter((s) => s.expiresAt > Date.now());
    db.sessions.push({
      tokenHash: hashToken(token),
      userId: user.id,
      expiresAt: Date.now() + SESSION_TTL_MS,
    });
    saveDb(db);
    setSessionCookie(res, token);
    res.json({ token, user: sanitizeUser(user) });
  });

  app.post('/api/auth/logout', (req, res) => {
    const { token } = extractToken(req);
    if (token) {
      const db = ensureDb();
      const targetHash = hashToken(token);
      db.sessions = db.sessions.filter((s) => s.tokenHash !== targetHash);
      saveDb(db);
    }
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  app.get('/api/auth/me', (req, res) => {
    const { token } = extractToken(req);
    if (!token) {
      res.json({ user: null });
      return;
    }
    const db = ensureDb();
    const now = Date.now();
    const tokenHash = hashToken(token);
    const session = db.sessions.find((s) => s.tokenHash === tokenHash && s.expiresAt > now);
    if (!session) {
      res.json({ user: null });
      return;
    }
    const user = db.users.find((u) => u.id === session.userId);
    res.json({ user: user ? sanitizeUser(user) : null });
  });

  app.put('/api/user/sync', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    const db = req.db!;
    const body = req.body as Partial<{
      displayName: string;
      setupCompleted: boolean;
      branding: Record<string, unknown>;
      asty: Record<string, unknown>;
      preferences: Record<string, unknown>;
      channels: unknown[];
      installedAsters: unknown[];
      notes: unknown[];
    }>;

    if (typeof body.displayName === 'string' && body.displayName.trim()) {
      user.displayName = body.displayName.trim().slice(0, 40);
    }
    if (typeof body.setupCompleted === 'boolean') {
      user.setupCompleted = body.setupCompleted;
    }
    if (body.branding && typeof body.branding === 'object') {
      user.branding = body.branding;
    }
    if (body.asty && typeof body.asty === 'object') {
      user.asty = body.asty;
    }
    if (body.preferences && typeof body.preferences === 'object') {
      user.preferences = body.preferences;
    }
    if (Array.isArray(body.channels)) {
      user.channels = body.channels.slice(0, 64);
    }
    if (Array.isArray(body.installedAsters)) {
      user.installedAsters = body.installedAsters.slice(0, 40);
    }
    if (Array.isArray(body.notes)) {
      user.notes = body.notes.slice(0, 100);
    }
    user.updatedAt = new Date().toISOString();
    saveDb(db);
    res.json({ user: sanitizeUser(user) });
  });

  app.post('/api/eshop/purchase', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    const db = req.db!;
    const body = req.body as { itemId?: string; archive?: unknown; channel?: unknown };
    const itemId = String(body.itemId || '').trim();
    const serverPrice = ESHOP_PRICE_TABLE.get(itemId);

    if (serverPrice === undefined) {
      res.status(404).json({ error: 'eShop item not found.' });
      return;
    }

    if (!user.ownedEshopIds.includes(itemId)) {
      if (user.coins < serverPrice) {
        res.status(400).json({ error: 'Not enough Citrus Coins. Play Citrus Run to earn more!' });
        return;
      }
      user.coins -= serverPrice;
      user.ownedEshopIds.push(itemId);
    }

    if (body.archive && typeof body.archive === 'object') {
      const incoming = body.archive as { metadata?: { id?: string } };
      const incomingId = incoming.metadata?.id;
      if (incomingId) {
        const exists = (user.installedAsters as { metadata?: { id?: string } }[]).some(
          (a) => a.metadata?.id === incomingId,
        );
        if (!exists) {
          user.installedAsters.push(body.archive);
        }
      }
    }

    if (body.channel && typeof body.channel === 'object') {
      const incomingCh = body.channel as { id?: string };
      if (incomingCh.id) {
        const exists = (user.channels as { id?: string }[]).some((c) => c.id === incomingCh.id);
        if (!exists) {
          user.channels.push(body.channel);
        }
      }
    }

    user.updatedAt = new Date().toISOString();
    saveDb(db);
    res.json({ user: sanitizeUser(user) });
  });

  app.post('/api/game/reward', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    const db = req.db!;
    const body = req.body as { coinsEarned?: number; score?: number };
    const coinsEarned = Math.max(0, Math.min(2500, Math.floor(Number(body.coinsEarned || 0))));
    const score = Math.max(0, Math.min(500000, Math.floor(Number(body.score || 0))));

    user.coins += coinsEarned;
    if (score > user.highScore) {
      user.highScore = score;
    }
    user.updatedAt = new Date().toISOString();
    saveDb(db);
    res.json({ user: sanitizeUser(user), coinsAdded: coinsEarned });
  });

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Asterisk 2: Citrus listening on http://localhost:${PORT}`);
  });
}

void startServer();
