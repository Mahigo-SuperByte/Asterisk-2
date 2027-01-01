import type { AsterArchive, ChannelItem, UserRecord } from '../types/os';

let memoryToken: string | null = null;

export function setAuthToken(token: string | null): void {
  memoryToken = token;
}

function buildHeaders(hasJson = true): HeadersInit {
  const headers: Record<string, string> = {};
  if (hasJson) headers['Content-Type'] = 'application/json';
  if (memoryToken) headers.Authorization = `Bearer ${memoryToken}`;
  return headers;
}

async function parseJson<T>(res: Response): Promise<T> {
  const text = await res.text();
  const data = text ? (JSON.parse(text) as T & { error?: string }) : ({} as T & { error?: string });
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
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
  if (res.status === 401) return null;
  const data = await parseJson<{ user: UserRecord }>(res);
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
