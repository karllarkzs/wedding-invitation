import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

export const ADMIN_COOKIE = "wedding_admin";
export const ADMIN_COOKIE_PATH = "/admin";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 7; // 7 days

/** Sessions are signed with ADMIN_SESSION_SECRET, or derived from the password. */
function secret() {
  const s = process.env.ADMIN_SESSION_SECRET || process.env.ADMIN_PASSWORD;
  return s ? `wedding-admin:${s}` : null;
}

const sign = (payload: string, key: string) => createHmac("sha256", key).update(payload).digest("base64url");

function safeEqual(a: string, b: string) {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}

/**
 * The key the scheduled sheet sync (netlify/functions/sheet-sync.mjs) sends to
 * /api/sheet-sync: a signature made with the admin secret, so the secret
 * itself never travels. Null when no admin secret is set.
 */
export function sheetSyncKey() {
  const key = secret();
  return key ? sign("sheet-sync", key) : null;
}

export function sheetSyncKeyMatches(input: string | null) {
  const key = sheetSyncKey();
  return Boolean(key && input) && safeEqual(input!, key!);
}

export function adminConfigured() {
  return Boolean(process.env.ADMIN_PASSWORD);
}

export function passwordMatches(input: string) {
  const expected = process.env.ADMIN_PASSWORD;
  return Boolean(expected) && safeEqual(input, expected!);
}

export function createSessionToken() {
  const key = secret();
  if (!key) throw new Error("ADMIN_PASSWORD is not set");
  const expires = String(Date.now() + SESSION_MAX_AGE * 1000);
  return `${expires}.${sign(expires, key)}`;
}

function verifySessionToken(token: string | undefined) {
  const key = secret();
  if (!key || !token) return false;
  const [expires, signature] = token.split(".");
  if (!expires || !signature || Number(expires) < Date.now()) return false;
  return safeEqual(signature, sign(expires, key));
}

/** Reads the httpOnly session cookie (a runtime API — call inside <Suspense>). */
export async function isAdmin() {
  const store = await cookies();
  return verifySessionToken(store.get(ADMIN_COOKIE)?.value);
}
