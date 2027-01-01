// server.ts
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import express from "express";
import { createServer as createViteServer } from "vite";

// src/data/eshopPrices.ts
var ESHOP_PRICES = [
  ["tangy-snake", 200],
  ["orbit-dodge", 250],
  ["mosambi-synth", 300],
  ["pomodoro-press", 150],
  ["habit-grove", 0],
  ["contrast-lab", 120],
  ["unit-converter", 0],
  ["asty-photo-booth", 0]
];
var ESHOP_PRICE_MAP = new Map(ESHOP_PRICES);

// src/utils/sessionCookie.ts
function isSecureHttpRequest(secureFlag, forwardedProto) {
  if (secureFlag) return true;
  if (!forwardedProto) return false;
  const proto = Array.isArray(forwardedProto) ? forwardedProto[0] : forwardedProto;
  return proto.split(",")[0]?.trim().toLowerCase() === "https";
}
function buildSessionCookieHeader(cookieName, token, ttlMs, isHttps) {
  const maxAgeSec = Math.max(0, Math.floor(ttlMs / 1e3));
  const encoded = encodeURIComponent(token);
  if (isHttps) {
    return `${cookieName}=${encoded}; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=${maxAgeSec}`;
  }
  return `${cookieName}=${encoded}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSec}`;
}
function buildClearSessionCookieHeader(cookieName, isHttps) {
  if (isHttps) {
    return `${cookieName}=; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=0`;
  }
  return `${cookieName}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

// server.ts
var PORT = Number(process.env.PORT || 3e3);
var DATA_DIR = path.resolve(process.cwd(), "data");
var DB_FILE = path.join(DATA_DIR, "asterisk-db.json");
var SESSION_COOKIE = "asterisk_session";
var SESSION_TTL_MS = 1e3 * 60 * 60 * 24 * 30;
function ensureDb() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(DB_FILE)) {
    const empty = { users: [], sessions: [] };
    fs.writeFileSync(DB_FILE, JSON.stringify(empty, null, 2), "utf8");
    return empty;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : []
    };
  } catch {
    return { users: [], sessions: [] };
  }
}
function saveDb(db) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), "utf8");
  fs.renameSync(tmpFile, DB_FILE);
}
function hashPassword(password, salt) {
  const actualSalt = salt || crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, actualSalt, 64).toString("hex");
  return { salt: actualSalt, hash: derived };
}
function verifyPassword(password, salt, storedHash) {
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(storedHash, "hex");
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}
function hashToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}
function sanitizeUser(user) {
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
    notes: user.notes
  };
}
function parseCookies(cookieHeader) {
  const out = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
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
function setSessionCookie(req, res, token) {
  const isHttps = isSecureHttpRequest(req.secure, req.headers["x-forwarded-proto"]);
  res.setHeader("Set-Cookie", buildSessionCookieHeader(SESSION_COOKIE, token, SESSION_TTL_MS, isHttps));
}
function clearSessionCookie(req, res) {
  const isHttps = isSecureHttpRequest(req.secure, req.headers["x-forwarded-proto"]);
  res.setHeader("Set-Cookie", buildClearSessionCookieHeader(SESSION_COOKIE, isHttps));
}
function extractToken(req) {
  const auth = req.headers.authorization;
  if (typeof auth === "string" && auth.startsWith("Bearer ")) {
    const t = auth.slice(7).trim();
    if (t) return { token: t, viaCookie: false };
  }
  const cookies = parseCookies(req.headers.cookie);
  if (cookies[SESSION_COOKIE]) {
    return { token: cookies[SESSION_COOKIE], viaCookie: true };
  }
  return { token: null, viaCookie: false };
}
function isOriginAllowed(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  const host = req.headers["x-forwarded-host"] || req.headers.host;
  if (!host) return false;
  try {
    const parsedOrigin = new URL(origin);
    return parsedOrigin.host === host;
  } catch {
    return false;
  }
}
function requireAuth(req, res, next) {
  const { token, viaCookie } = extractToken(req);
  if (!token) {
    res.status(401).json({ error: "Authentication required." });
    return;
  }
  if (viaCookie && !["GET", "HEAD", "OPTIONS"].includes(req.method) && !isOriginAllowed(req)) {
    res.status(403).json({ error: "Invalid request origin." });
    return;
  }
  const db = ensureDb();
  const now = Date.now();
  db.sessions = db.sessions.filter((s) => s.expiresAt > now);
  const tokenHash = hashToken(token);
  const session = db.sessions.find((s) => s.tokenHash === tokenHash);
  if (!session) {
    res.status(401).json({ error: "Session expired. Please sign in again." });
    return;
  }
  const user = db.users.find((u) => u.id === session.userId);
  if (!user) {
    res.status(401).json({ error: "Account not found." });
    return;
  }
  req.user = user;
  req.db = db;
  req.tokenHash = tokenHash;
  next();
}
async function startServer() {
  const app = express();
  app.set("trust proxy", true);
  app.use(express.json({ limit: "4mb" }));
  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok", os: "Asterisk 2: Citrus" });
  });
  app.get("/api/auth/accounts", (_req, res) => {
    const db = ensureDb();
    const list = db.users.map((u) => ({
      id: u.id,
      username: u.username,
      displayName: u.displayName,
      asty: u.asty,
      updatedAt: u.updatedAt
    }));
    res.json({ accounts: list });
  });
  app.post("/api/auth/register", (req, res) => {
    const body = req.body;
    const username = String(body.username || "").trim().toLowerCase().replace(/[^a-z0-9_.-]/g, "").slice(0, 28);
    const displayName = String(body.displayName || "").trim().slice(0, 40);
    const password = String(body.password || "");
    if (username.length < 3) {
      res.status(400).json({ error: "Username must be at least 3 characters (letters, numbers, _, ., -)." });
      return;
    }
    if (displayName.length < 1) {
      res.status(400).json({ error: "Please enter a display name." });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: "Password must be at least 6 characters." });
      return;
    }
    const db = ensureDb();
    if (db.users.some((u) => u.username === username)) {
      res.status(409).json({ error: "That username is already taken." });
      return;
    }
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const { salt, hash } = hashPassword(password);
    const newUser = {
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
        bio: "Building & playing inside Asterisk 2: Citrus.",
        website: "",
        location: "Citrus OS",
        role: "Creator",
        favoriteCitrus: "Orange"
      },
      asty: body.defaults?.asty || {},
      preferences: body.defaults?.preferences || {},
      channels: [],
      ownedEshopIds: [],
      installedAsters: [],
      notes: []
    };
    const token = crypto.randomBytes(32).toString("hex");
    db.users.push(newUser);
    db.sessions.push({
      tokenHash: hashToken(token),
      userId: newUser.id,
      expiresAt: Date.now() + SESSION_TTL_MS
    });
    saveDb(db);
    setSessionCookie(req, res, token);
    res.status(201).json({ token, user: sanitizeUser(newUser) });
  });
  app.post("/api/auth/login", (req, res) => {
    const body = req.body;
    const username = String(body.username || "").trim().toLowerCase();
    const password = String(body.password || "");
    if (!username || !password) {
      res.status(400).json({ error: "Username and password are required." });
      return;
    }
    const db = ensureDb();
    const user = db.users.find((u) => u.username === username);
    if (!user || !verifyPassword(password, user.passwordSalt, user.passwordHash)) {
      res.status(401).json({ error: "Invalid username or password." });
      return;
    }
    const token = crypto.randomBytes(32).toString("hex");
    db.sessions = db.sessions.filter((s) => s.expiresAt > Date.now());
    db.sessions.push({
      tokenHash: hashToken(token),
      userId: user.id,
      expiresAt: Date.now() + SESSION_TTL_MS
    });
    saveDb(db);
    setSessionCookie(req, res, token);
    res.json({ token, user: sanitizeUser(user) });
  });
  app.post("/api/auth/logout", (req, res) => {
    const { token } = extractToken(req);
    if (token) {
      const db = ensureDb();
      const targetHash = hashToken(token);
      db.sessions = db.sessions.filter((s) => s.tokenHash !== targetHash);
      saveDb(db);
    }
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });
  app.get("/api/auth/me", (req, res) => {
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
  app.put("/api/user/sync", requireAuth, (req, res) => {
    const user = req.user;
    const db = req.db;
    const body = req.body;
    if (typeof body.displayName === "string" && body.displayName.trim()) {
      user.displayName = body.displayName.trim().slice(0, 40);
    }
    if (typeof body.setupCompleted === "boolean") {
      user.setupCompleted = body.setupCompleted;
    }
    if (body.branding && typeof body.branding === "object") {
      user.branding = body.branding;
    }
    if (body.asty && typeof body.asty === "object") {
      user.asty = body.asty;
    }
    if (body.preferences && typeof body.preferences === "object") {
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
    user.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    saveDb(db);
    res.json({ user: sanitizeUser(user) });
  });
  app.post("/api/eshop/purchase", requireAuth, (req, res) => {
    const user = req.user;
    const db = req.db;
    const body = req.body;
    const itemId = String(body.itemId || "").trim();
    const serverPrice = ESHOP_PRICE_MAP.get(itemId);
    if (serverPrice === void 0) {
      res.status(404).json({ error: "eShop item not found." });
      return;
    }
    if (!user.ownedEshopIds.includes(itemId)) {
      if (user.coins < serverPrice) {
        res.status(400).json({ error: "Not enough Citrus Coins. Play Citrus Run to earn more!" });
        return;
      }
      user.coins -= serverPrice;
      user.ownedEshopIds.push(itemId);
    }
    if (body.archive && typeof body.archive === "object") {
      const incoming = body.archive;
      const incomingId = incoming.metadata?.id;
      if (incomingId) {
        const exists = user.installedAsters.some(
          (a) => a.metadata?.id === incomingId
        );
        if (!exists) {
          user.installedAsters.push(body.archive);
        }
      }
    }
    if (body.channel && typeof body.channel === "object") {
      const incomingCh = body.channel;
      if (incomingCh.id) {
        const exists = user.channels.some((c) => c.id === incomingCh.id);
        if (!exists) {
          user.channels.push(body.channel);
        }
      }
    }
    user.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    saveDb(db);
    res.json({ user: sanitizeUser(user) });
  });
  app.post("/api/game/reward", requireAuth, (req, res) => {
    const user = req.user;
    const db = req.db;
    const body = req.body;
    const coinsEarned = Math.max(0, Math.min(2500, Math.floor(Number(body.coinsEarned || 0))));
    const score = Math.max(0, Math.min(5e5, Math.floor(Number(body.score || 0))));
    user.coins += coinsEarned;
    if (score > user.highScore) {
      user.highScore = score;
    }
    user.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    saveDb(db);
    res.json({ user: sanitizeUser(user), coinsAdded: coinsEarned });
  });
  if (process.env.NODE_ENV === "production") {
    const distPath = path.resolve(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  }
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Asterisk 2: Citrus listening on http://localhost:${PORT}`);
  });
}
void startServer();
