export function isSecureHttpRequest(
  secureFlag: boolean | undefined,
  forwardedProto: string | string[] | undefined,
): boolean {
  if (secureFlag) return true;
  if (!forwardedProto) return false;
  const proto = Array.isArray(forwardedProto) ? forwardedProto[0] : forwardedProto;
  return proto.split(',')[0]?.trim().toLowerCase() === 'https';
}

export function buildSessionCookieHeader(
  cookieName: string,
  token: string,
  ttlMs: number,
  isHttps: boolean,
): string {
  const maxAgeSec = Math.max(0, Math.floor(ttlMs / 1000));
  const encoded = encodeURIComponent(token);
  if (isHttps) {
    return `${cookieName}=${encoded}; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=${maxAgeSec}`;
  }
  return `${cookieName}=${encoded}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSec}`;
}

export function buildClearSessionCookieHeader(cookieName: string, isHttps: boolean): string {
  if (isHttps) {
    return `${cookieName}=; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=0`;
  }
  return `${cookieName}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}
