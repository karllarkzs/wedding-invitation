import "server-only";
import { wedding } from "@/config/wedding.config";
import { coupleNames, formatDate } from "./datetime";
import { publicSiteUrl } from "./site";
import { appendMissingLinks, assignMissingCodes, syncSavedSeats } from "./sheets";

export type SheetSyncResult = {
  /** Guests who got a personal link code. */
  codes: number;
  /** Family/entourage added to (or taken out of) the RSVPs tab. */
  seatsAdded: number;
  seatsRemoved: number;
  /** Invitations added to the Links tab. */
  links: number;
};

/** The message in the Links tab, ready to paste into Messenger or Viber. */
const inviteMessage = (link: string) =>
  `Hello! You're invited to ${coupleNames}'s wedding on ${formatDate(wedding.date)}. Here's your personal invitation: ${link}`;

/**
 * Brings the Google Sheet up to date after guests were added or changed:
 * personal link codes for new guests, family/entourage in the RSVPs tab, and
 * new invitations in the Links tab. Runs on Refresh in /admin, and every few
 * minutes on its own (netlify/functions/sheet-sync.mjs → /api/sheet-sync).
 */
export async function syncSheet(): Promise<SheetSyncResult> {
  const codes = await assignMissingCodes();
  const seats = await syncSavedSeats();
  const links = publicSiteUrl ? await appendMissingLinks(publicSiteUrl, inviteMessage) : 0;
  return { codes, seatsAdded: seats.added, seatsRemoved: seats.removed, links };
}
