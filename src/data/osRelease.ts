export interface OsReleaseInfo {
  name: string;
  version: string;
  codename: string;
  buildDate: string;
}

export const OS_RELEASE: OsReleaseInfo = {
  name: 'Asterisk 2',
  version: '2.9.0',
  codename: 'Kinnow',
  buildDate: '2027-01-01',
};

export interface OsReleaseOverride {
  osBaseVersion?: string;
  osVersion?: string;
  osCodename?: string;
}

export function normalizeOsVersion(raw: string): string {
  const cleaned = raw.trim().replace(/^v+/i, '');
  return cleaned || OS_RELEASE.version;
}

export function formatOsVersionLabel(version: string): string {
  return `v${normalizeOsVersion(version)}`;
}

/**
 * Resolves the active OS version and codename.
 * - Uses the user's applied OS update when it matches the current build base.
 * - Automatically resets to the new build OS_RELEASE when the OS codebase updates.
 */
export function resolveActiveOsRelease(
  override?: OsReleaseOverride | null,
  base: OsReleaseInfo = OS_RELEASE,
): OsReleaseInfo {
  if (
    override?.osVersion &&
    override.osBaseVersion === base.version
  ) {
    return {
      ...base,
      version: normalizeOsVersion(override.osVersion),
      codename: override.osCodename?.trim() || base.codename,
    };
  }
  return base;
}
