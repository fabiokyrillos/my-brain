import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";

/** What the WhatsApp door shares between its two routes. It never touches the secret key (see supabase/system.ts). */

export type Send = { to: string; text: string };

/** The answer n8n expects from both routes: it sends each item. */
export function answer(send: Send[] = []) {
  return Response.json({ send });
}

/** True when the request carries `x-brain-secret` equal to BRAIN_DOOR_SECRET (constant time). */
export function authorized(request: Request) {
  const expected = process.env.BRAIN_DOOR_SECRET;
  const given = request.headers.get("x-brain-secret");
  if (!expected || !given) return false;
  const digest = (v: string) => createHash("sha256").update(v).digest();
  return timingSafeEqual(digest(given), digest(expected));
}

/**
 * The key a phone number is matched by: area code plus the last eight digits, because Brazilian mobiles
 * reach WhatsApp with or without the ninth digit. Numbers outside Brazil are compared whole.
 */
export function phoneKey(phone: string) {
  const d = phone.replace(/\D/g, "");
  return d.startsWith("55") && (d.length === 12 || d.length === 13) ? d.slice(2, 4) + d.slice(-8) : d;
}
