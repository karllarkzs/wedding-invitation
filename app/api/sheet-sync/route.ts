import { NextResponse } from "next/server";
import { sheetSyncKeyMatches } from "@/lib/auth";
import { syncSheet } from "@/lib/sheet-sync";
import { sheetsConfigured } from "@/lib/sheets";

const json = (body: object, status = 200) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });

/**
 * Brings the Google Sheet up to date (new guests' codes, family/entourage in
 * the RSVPs tab, new rows in the Links tab). Called every few minutes by the
 * scheduled function in netlify/functions/sheet-sync.mjs, which signs the
 * request with the admin secret; anyone else gets 401.
 */
export async function POST(request: Request) {
  if (!sheetSyncKeyMatches(request.headers.get("x-sync-key"))) return json({ ok: false }, 401);
  if (!sheetsConfigured()) return json({ ok: false, error: "Google Sheets isn't configured." }, 503);
  try {
    return json({ ok: true, ...(await syncSheet()) });
  } catch (err) {
    console.error("[sheet-sync] Failed:", err);
    return json({ ok: false, error: "Couldn't update the Google Sheet." }, 500);
  }
}
