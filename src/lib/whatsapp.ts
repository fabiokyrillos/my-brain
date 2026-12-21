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

export type Inbound =
  | { kind: "ignore" }
  | { kind: "invalid"; keys: string[] }
  | {
      kind: "message";
      phone: string; // the author's digits, used only to find the member
      device: boolean; // the JID carried a linked-device suffix (`<digits>:<device>@`), stripped from `phone`
      id: string;
      text: string | null;
      quoted: string | null; // the text of the message a reply answers
      audio: { base64: string | null; mimetype: string; seconds: number | null } | null;
      image: boolean;
    };

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : null);
const text = (v: unknown) => (typeof v === "string" && v.trim() ? v : null);

/** Names of the payload's keys, two levels down, for a log line: never its values. */
function keysOf(body: unknown): string[] {
  const top = obj(body);
  if (!top) return [Array.isArray(body) ? "<array>" : typeof body];
  const data = obj(top.data);
  return [
    ...Object.keys(top),
    ...(data ? Object.keys(data).map((k) => `data.${k}`) : []),
    ...Object.keys(obj(data?.key) ?? {}).map((k) => `data.key.${k}`),
    ...Object.keys(obj(data?.message) ?? {}).map((k) => `data.message.${k}`),
  ];
}

const WRAPPERS = new Set(["messageContextInfo", "base64", "senderKeyDistributionMessage"]);
const SILENT = new Set(["reactionMessage", "protocolMessage", "editedMessage", "pollUpdateMessage", "keepInChatMessage"]);

const QUOTE_MAX = 600;

/**
 * The text of the message a reply quotes, or null. Baileys puts it in the message's own node, Evolution may put it
 * beside the message. The quoted author's number (`participant`) is never read.
 */
function quotedText(data: Obj, message: Obj) {
  for (const holder of [obj(message.extendedTextMessage), obj(message.audioMessage), data]) {
    const quoted = obj(obj(holder?.contextInfo)?.quotedMessage);
    const said = text(quoted?.conversation) ?? text(obj(quoted?.extendedTextMessage)?.text);
    // Cut by character: half an emoji would be refused by the database.
    if (said) return Array.from(said.trim()).slice(0, QUOTE_MAX).join("");
  }
  return null;
}

/** Reads Evolution's `messages.upsert` webhook defensively: its shape varies between versions. */
export function parseInbound(body: unknown): Inbound {
  const top = obj(body);
  if (!top) return { kind: "invalid", keys: keysOf(body) };

  const event = typeof top.event === "string" ? top.event.toLowerCase().replace(/_/g, ".") : null;
  if (event && event !== "messages.upsert") return { kind: "ignore" };

  const data = obj(Array.isArray(top.data) ? top.data[0] : top.data);
  const key = obj(data?.key);
  const id = text(key?.id);
  if (!data || !key || !id) return { kind: "invalid", keys: keysOf(body) };
  if (key.fromMe === true) return { kind: "ignore" };

  // Groups, broadcasts, status and channels. The top-level `sender` is the bot's own number: never read.
  const remote = text(key.remoteJid) ?? "";
  if (/@(g\.us|broadcast|newsletter)$/.test(remote) || remote.startsWith("status@")) return { kind: "ignore" };
  const jid = [key.senderPn, key.remoteJidAlt, key.remoteJid]
    .map(text)
    .find((v): v is string => v !== null && v.endsWith("@s.whatsapp.net"));
  if (!jid) return { kind: "ignore" };
  // A linked device (WhatsApp Web, Desktop) appends `:<device>` to the number: only what comes before it counts.
  const user = jid.split("@")[0];
  const phone = user.split(":")[0].replace(/\D/g, "");
  const device = user.includes(":");

  let message = obj(data.message);
  const wrapped = obj(obj(message?.ephemeralMessage)?.message);
  if (wrapped) message = { ...wrapped, base64: message?.base64 };
  if (!message) return { kind: "invalid", keys: keysOf(body) };

  // Reactions, edits, deletions and key exchanges are not messages to answer.
  const content = Object.keys(message).filter((k) => !WRAPPERS.has(k));
  if (content.length === 0 || content.some((k) => SILENT.has(k))) return { kind: "ignore" };

  const typed = text(message.conversation) ?? text(obj(message.extendedTextMessage)?.text);
  const audioMessage = obj(message.audioMessage);
  const audio = audioMessage
    ? {
        base64: text(message.base64) ?? text(data.base64),
        mimetype: text(audioMessage.mimetype) ?? "audio/ogg",
        seconds: typeof audioMessage.seconds === "number" ? audioMessage.seconds : null,
      }
    : null;
  return { kind: "message", phone, device, id, text: typed, quoted: quotedText(data, message), audio, image: Boolean(message.imageMessage) };
}
