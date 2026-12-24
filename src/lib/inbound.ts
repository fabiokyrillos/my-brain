/** Reads what Evolution sends for one WhatsApp message. No imports and no secrets: the tests run it alone. */

export type Inbound =
  | { kind: "ignore" }
  | { kind: "invalid"; keys: string[] }
  | {
      kind: "message";
      phone: string; // the author's digits, used only to find the member
      device: boolean; // the JID carried a linked-device suffix (`<digits>:<device>@`), stripped from `phone`
      id: string;
      text: string | null; // typed, or the caption of a photo or of a file
      quoted: string | null; // the text of the message a reply answers
      audio: { base64: string | null; mimetype: string; seconds: number | null } | null;
      photo: Photo | null;
      file: SentFile | null;
    };

/** A photo, or a file that is a picture (`document`), which WhatsApp sends as it is, whatever its size. */
export type Photo = { base64: string | null; document: boolean };

/** Whatever was sent as a file, a picture too, or a video: its name and its type as the message says them, which proves nothing. */
export type SentFile = { base64: string | null; name: string | null; type: string | null };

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
// `albumMessage` only announces the photos that follow, each a message of its own; `associatedChildMessage` is the copy
// in high definition of a photo that already came.
const SILENT = new Set(["reactionMessage", "protocolMessage", "editedMessage", "pollUpdateMessage", "keepInChatMessage", "albumMessage", "associatedChildMessage"]);

const QUOTE_MAX = 600;

/**
 * The text of the message a reply quotes, or null. Baileys puts it in the message's own node, Evolution may put it
 * beside the message. The quoted author's number (`participant`) is never read.
 */
function quotedText(data: Obj, message: Obj) {
  for (const holder of [obj(message.extendedTextMessage), obj(message.audioMessage), obj(message.imageMessage), obj(message.documentMessage), data]) {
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
  // A conversation with disappearing messages wraps each one, and a document with a caption is wrapped too.
  for (const wrapper of ["ephemeralMessage", "documentWithCaptionMessage"]) {
    const wrapped = obj(obj(message?.[wrapper])?.message);
    if (wrapped) message = { ...wrapped, base64: message?.base64 ?? wrapped.base64 };
  }
  if (!message) return { kind: "invalid", keys: keysOf(body) };

  // Reactions, edits, deletions and key exchanges are not messages to answer.
  const content = Object.keys(message).filter((k) => !WRAPPERS.has(k));
  if (content.length === 0 || content.some((k) => SILENT.has(k))) return { kind: "ignore" };

  const base64 = text(message.base64) ?? text(data.base64);
  const image = obj(message.imageMessage);
  const file = obj(message.documentMessage);
  const picture = image ?? (text(file?.mimetype)?.startsWith("image/") ? file : null);
  const sent = file ?? obj(message.videoMessage) ?? obj(message.ptvMessage);
  const name = text(file?.fileName) ?? text(file?.title);
  // Some phones repeat the name of a file as its caption: nobody wrote that.
  const caption = text((image ?? file)?.caption);
  const typed = text(message.conversation) ?? text(obj(message.extendedTextMessage)?.text) ?? (caption && caption.trim() === name?.trim() ? null : caption);
  const audioMessage = obj(message.audioMessage);
  const audio = audioMessage
    ? {
        base64,
        mimetype: text(audioMessage.mimetype) ?? "audio/ogg",
        seconds: typeof audioMessage.seconds === "number" ? audioMessage.seconds : null,
      }
    : null;
  return {
    kind: "message", phone, device, id, text: typed, quoted: quotedText(data, message), audio,
    photo: picture && { base64, document: !image },
    file: sent && { base64, name, type: text(sent.mimetype) },
  };
}
