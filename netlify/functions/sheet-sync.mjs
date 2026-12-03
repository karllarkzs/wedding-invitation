import { createHmac } from "node:crypto";

/**
 * Every 5 minutes, asks the site to bring the Google Sheet up to date, so a
 * guest typed into the Guests tab gets their personal link (and their row in
 * the Links tab) without anyone pressing Refresh in /admin.
 *
 * The request is signed the same way lib/auth.ts `sheetSyncKey()` does, with
 * the admin secret that's already set on Netlify; no extra setting needed.
 * Scheduled functions only run on the live (production) site.
 */
export default async function sheetSync() {
  const site = process.env.URL || process.env.NEXT_PUBLIC_SITE_URL;
  const secret = process.env.ADMIN_SESSION_SECRET || process.env.ADMIN_PASSWORD;
  if (!site || !secret) {
    console.log("[sheet-sync] skipped: site address or admin secret missing");
    return;
  }
  const key = createHmac("sha256", `wedding-admin:${secret}`).update("sheet-sync").digest("base64url");
  const res = await fetch(`${site.replace(/\/+$/, "")}/api/sheet-sync`, { method: "POST", headers: { "x-sync-key": key } });
  console.log(`[sheet-sync] ${res.status} ${await res.text()}`);
}

export const config = { schedule: "*/5 * * * *" };
