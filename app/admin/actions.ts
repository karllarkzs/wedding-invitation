"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  ADMIN_COOKIE,
  ADMIN_COOKIE_PATH,
  SESSION_MAX_AGE,
  adminConfigured,
  createSessionToken,
  isAdmin,
  passwordMatches,
} from "@/lib/auth";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { syncSheet } from "@/lib/sheet-sync";

export type LoginState = { error: string | null };

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  if (!adminConfigured()) {
    return { error: "ADMIN_PASSWORD isn't set on the server yet. Add it to your environment variables." };
  }

  const ip = clientIp(await headers());
  if (!rateLimit(`admin-login:${ip}`, { limit: 8, windowMs: 15 * 60 * 1000 }).ok) {
    return { error: "Too many attempts. Please wait a few minutes and try again." };
  }

  const password = String(formData.get("password") ?? "");
  if (!passwordMatches(password)) {
    return { error: "That password isn't right." };
  }

  (await cookies()).set(ADMIN_COOKIE, createSessionToken(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: ADMIN_COOKIE_PATH,
    maxAge: SESSION_MAX_AGE,
  });
  redirect("/admin");
}

export async function logout() {
  (await cookies()).set(ADMIN_COOKIE, "", { path: ADMIN_COOKIE_PATH, maxAge: 0 });
  redirect("/admin");
}

/**
 * Refresh in /admin: gives guests added to the sheet since last time their
 * personal link code, lists family and entourage in the RSVPs tab, and adds
 * new invitations to the Links tab. (The same also runs every few minutes on
 * its own; Refresh is for when you want it right away.)
 */
export async function createMissingLinks(): Promise<{
  added: number;
  seatsAdded: number;
  seatsRemoved: number;
  linksAdded: number;
  error: string | null;
}> {
  const none = { added: 0, seatsAdded: 0, seatsRemoved: 0, linksAdded: 0 };
  if (!(await isAdmin())) return { ...none, error: "Please sign in again." };
  try {
    const r = await syncSheet();
    return { added: r.codes, seatsAdded: r.seatsAdded, seatsRemoved: r.seatsRemoved, linksAdded: r.links, error: null };
  } catch (err) {
    console.error("[admin] Failed to refresh:", err);
    return { ...none, error: "Couldn't update the Google Sheet. Please try again." };
  }
}
