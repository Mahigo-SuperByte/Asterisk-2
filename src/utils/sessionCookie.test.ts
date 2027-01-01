import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildClearSessionCookieHeader,
  buildSessionCookieHeader,
  isSecureHttpRequest,
} from './sessionCookie.ts';
import { ESHOP_CATALOG } from '../data/eshopCatalog.ts';
import { ESHOP_PRICE_MAP } from '../data/eshopPrices.ts';

test('buildSessionCookieHeader uses SameSite=Lax without Secure on local HTTP', () => {
  const header = buildSessionCookieHeader('asterisk_session', 'abc123', 60_000, false);
  assert.ok(header.includes('HttpOnly'));
  assert.ok(header.includes('SameSite=Lax'));
  assert.equal(header.includes('Secure'), false);
  assert.equal(header.includes('SameSite=None'), false);
});

test('buildSessionCookieHeader uses Secure; SameSite=None; Partitioned on HTTPS', () => {
  const header = buildSessionCookieHeader('asterisk_session', 'abc123', 60_000, true);
  assert.ok(header.includes('HttpOnly'));
  assert.ok(header.includes('Secure'));
  assert.ok(header.includes('SameSite=None'));
  assert.ok(header.includes('Partitioned'));

  const cleared = buildClearSessionCookieHeader('asterisk_session', false);
  assert.ok(cleared.includes('Max-Age=0'));
  assert.equal(cleared.includes('Secure'), false);
});

test('isSecureHttpRequest detects forwarded https proxy headers accurately', () => {
  assert.equal(isSecureHttpRequest(false, 'http'), false);
  assert.equal(isSecureHttpRequest(false, undefined), false);
  assert.equal(isSecureHttpRequest(false, 'https, http'), true);
  assert.equal(isSecureHttpRequest(true, undefined), true);
});

test('ESHOP_PRICE_MAP covers every item in ESHOP_CATALOG with matching price', () => {
  for (const item of ESHOP_CATALOG) {
    assert.equal(
      ESHOP_PRICE_MAP.get(item.id),
      item.price,
      `Server price mismatch for eShop item "${item.id}"`,
    );
  }
});
