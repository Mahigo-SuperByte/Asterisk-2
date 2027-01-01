import type { AsterArchive, ChannelItem, UserRecord } from '../types/os';

const AUTH_TOKEN_KEY = 'asterisk:session-token';

function readStoredToken(): string | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage.getItem(AUTH_TOKEN_KEY);
    }
  } catch {
    // Ignore storage restriction
  }
  return null;
}

let memoryToken: string | null = readStoredToken();

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export function setAuthToken(token: string | null): void {
  memoryToken = token;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      if (token) window.localStorage.setItem(AUTH_TOKEN_KEY, token);
      else window.localStorage.removeItem(AUTH_TOKEN_KEY);
    }
  } catch {
    // Ignore storage restriction
  }
}

function buildHeaders(hasJson = true): HeadersInit {
  const headers: Record<string, string> = {};
  if (hasJson) headers['Content-Type'] = 'application/json';
  if (memoryToken) headers.Authorization = `Bearer ${memoryToken}`;
  return headers;
}

async function parseJson<T>(res: Response): Promise<T> {
  const text = await res.text();
  let data: T & { error?: string } = {} as T & { error?: string };
  if (text) {
    try {
      data = JSON.parse(text) as T & { error?: string };
    } catch {
      if (!res.ok) {
        throw new ApiError(res.statusText || `Request failed (${res.status})`, res.status);
      }
      throw new ApiError('Invalid server JSON response', res.status);
    }
  }
  if (!res.ok) {
    throw new ApiError(data.error || `Request failed (${res.status})`, res.status);
  }
  return data;
}

export interface ServerAccountSummary {
  id: string;
  username: string;
  displayName: string;
  asty: UserRecord['asty'];
  updatedAt: string;
}

export async function apiListAccounts(): Promise<ServerAccountSummary[]> {
  const res = await fetch('/api/auth/accounts', { credentials: 'same-origin' });
  const data = await parseJson<{ accounts: ServerAccountSummary[] }>(res);
  return data.accounts || [];
}

export async function apiRegister(payload: {
  username: string;
  displayName: string;
  password: string;
  defaults: {
    branding: UserRecord['branding'];
    asty: UserRecord['asty'];
    preferences: UserRecord['preferences'];
    channels: UserRecord['channels'];
    notes: UserRecord['notes'];
  };
}): Promise<{ token: string; user: UserRecord }> {
  const res = await fetch('/api/auth/register', {
    method: 'POST',
    credentials: 'same-origin',
    headers: buildHeaders(true),
    body: JSON.stringify(payload),
  });
  const data = await parseJson<{ token: string; user: UserRecord }>(res);
  setAuthToken(data.token);
  return data;
}

export async function apiLogin(payload: {
  username: string;
  password: string;
}): Promise<{ token: string; user: UserRecord }> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    credentials: 'same-origin',
    headers: buildHeaders(true),
    body: JSON.stringify(payload),
  });
  const data = await parseJson<{ token: string; user: UserRecord }>(res);
  setAuthToken(data.token);
  return data;
}

export async function apiLogout(): Promise<void> {
  await fetch('/api/auth/logout', {
    method: 'POST',
    credentials: 'same-origin',
    headers: buildHeaders(false),
  }).catch(() => {});
  setAuthToken(null);
}

export async function apiMe(): Promise<UserRecord | null> {
  const res = await fetch('/api/auth/me', {
    credentials: 'same-origin',
    headers: buildHeaders(false),
  });
  if (res.status === 401) {
    setAuthToken(null);
    return null;
  }
  const data = await parseJson<{ user: UserRecord | null }>(res);
  if (!data.user && memoryToken) {
    setAuthToken(null);
  }
  return data.user;
}

export async function apiSyncUser(patch: Partial<UserRecord>): Promise<UserRecord> {
  const res = await fetch('/api/user/sync', {
    method: 'PUT',
    credentials: 'same-origin',
    headers: buildHeaders(true),
    body: JSON.stringify(patch),
  });
  const data = await parseJson<{ user: UserRecord }>(res);
  return data.user;
}

export async function apiPurchaseEshopItem(payload: {
  itemId: string;
  archive: AsterArchive;
  channel: ChannelItem;
}): Promise<UserRecord> {
  const res = await fetch('/api/eshop/purchase', {
    method: 'POST',
    credentials: 'same-origin',
    headers: buildHeaders(true),
    body: JSON.stringify(payload),
  });
  const data = await parseJson<{ user: UserRecord }>(res);
  return data.user;
}

export async function apiRewardGame(payload: {
  coinsEarned: number;
  score: number;
}): Promise<{ user: UserRecord; coinsAdded: number }> {
  const res = await fetch('/api/game/reward', {
    method: 'POST',
    credentials: 'same-origin',
    headers: buildHeaders(true),
    body: JSON.stringify(payload),
  });
  return parseJson<{ user: UserRecord; coinsAdded: number }>(res);
}
