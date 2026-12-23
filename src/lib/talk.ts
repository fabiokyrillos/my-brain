/** The conversation as the browser gets it: words already written, and what each "Desfazer" needs. No imports: the tests run it alone. */

/** Which action takes back what the assistant did: `UNDO`, in `src/components/messages.tsx`. */
export type Undo = "entry" | "reminder" | "transaction" | "plan" | "house" | "us" | "removed";

export type Card =
  /** What the assistant did, in one line, with "Desfazer", unless `undo` is null. `fields`: what the action needs to find it. */
  | { is: "done"; text: string; href?: string; undo: Undo | null; fields: Record<string, string | number>; files?: number }
  /** What is left of it once it was undone. */
  | { is: "gone"; text: string }
  /** A reminder it proposes, waiting for the person's word. */
  | { is: "ask"; id: string; title: string; when: string };

/** `at`: when it was said. `page`: where the figures of an answer are, when they are those of one page of the app. */
export type Shown = { id: string; role: "user" | "assistant"; content: string; at: string; cards: Card[]; sources: { id: string; text: string; files: number }[]; page: { text: string; href: string } | null };

/** One conversation, whole. */
export type Talk = {
  id: string;
  title: string;
  messages: Shown[];
  /** Older messages exist and are not here. */
  more: boolean;
  /** How many messages it has, those that are not here too. */
  count: number;
  /** The last message is the person's, and its answer may still come. */
  waiting: boolean;
  /** When it was read, by the server's clock. */
  at: number;
};

/** The conversation used last. `ago`: how long ago its last message was, in milliseconds, when it was read. */
export type LastTalk = { id: string; title: string; ago: number; waiting: boolean; answer: Answer | null };
export type Answer = { id: string; content: string };

/** What every answer of the server says. `open`: the conversation asked for, or null when it is a new one. */
export type Reading = { member: string; timezone: string; at: number; open: Talk | null; last: LastTalk | null };

/** Some of the member's conversations, newest first, for the list. `next`: where the following ones begin. */
export type TalkPage = { talks: { id: string; title: string; day: string; time: string; count: number }[]; next: string | null };

/** How long a conversation stays open after its last message, or after the person chose it. Later, a new one begins. */
export const OPEN_FOR = 30 * 60 * 1000;
export const stillOpen = (ago: number) => ago <= OPEN_FOR;

const TITLE = 48;
/**
 * The title of a conversation: the first thing the person wrote in it, in one line, with a capital letter, cut at the end
 * of a word. A title that was cut already, when it was stored, comes out the same way.
 */
export function titleOf(text: string) {
  const line = text.replace(/\s+/g, " ").trim();
  const whole = line.replace(/…$/, "").trimEnd();
  const letters = [...whole.replace(/^([^\p{L}\p{N}]*)(\p{L})/u, (_, before: string, first: string) => before + first.toLocaleUpperCase("pt-BR"))];
  if (letters.length <= TITLE) return letters.join("") + line.slice(whole.length).trimStart();
  const cut = letters.slice(0, TITLE).join("");
  // Between two words, unless the last one is most of it.
  const space = letters[TITLE] === " " ? cut.length : cut.lastIndexOf(" ");
  return `${cut.slice(0, space > TITLE / 2 ? space : cut.length).replace(/[\s,;:.–—-]+$/, "")}…`;
}

/** A pair of two asterisks around words of one line: the one thing of Markdown that an answer has. */
const BOLD = /\*\*(?=[^\s*])([^\n]*?[^\s*])\*\*/g;
/** An answer in pieces, those between a pair in bold. A pair that is not closed is text like any other. */
export function boldParts(text: string): { text: string; bold: boolean }[] {
  // `split` puts what the pattern holds at the odd places.
  return text.split(BOLD).map((piece, i) => ({ text: piece, bold: i % 2 === 1 })).filter((p) => p.text !== "");
}
/** The same for WhatsApp, where one asterisk does it. */
export const boldForWhatsapp = (text: string) => text.replace(BOLD, "*$1*");
/** The words alone, for a line that has no bold and for a voice. */
export const withoutBold = (text: string) => text.replace(BOLD, "$1");

const PAUSE = 30 * 60 * 1000;
/** Whether the time stands before a message: the first one, one after a pause, or one of another day. `day`: its local date. */
export const saysWhen = (m: { at: number; day: string }, before: { at: number; day: string } | null) => !before || m.at - before.at > PAUSE || m.day !== before.day;

/** What the bubble of an answer under way says, `ms` after the message was sent: true whatever the assistant is doing. */
const WAITING = [
  { from: 0, text: "" },
  { from: 1000, text: "Pensando…" },
  { from: 3000, text: "Buscando nas suas informações…" },
  { from: 8000, text: "Montando a resposta…" },
  { from: 20_000, text: "Está demorando mais que o normal. Ainda estou aqui." },
];
/** `next`: when the words change again, in the same count; null when they do not. */
export function waitingWords(ms: number) {
  const at = Math.max(WAITING.findLastIndex((w) => ms >= w.from), 0);
  return { text: WAITING[at].text, next: WAITING[at + 1]?.from ?? null };
}

/**
 * Which conversation is open, kept on the device in a cookie, so that the server reads the right one with the page:
 * its id, or "nova", and when it was last used. The browser forgets it by itself after `OPEN_FOR`.
 */
export const OPEN_COOKIE = "conversa-aberta";
export const openCookie = (id: string | null, now: number) => `${id ?? "nova"}.${now}`;
export function readOpenCookie(value: string | undefined, now: number): { id: string | null; at: number } | null {
  const [, id, at] = /^(nova|[\da-f-]{36})\.(\d+)$/.exec(value ?? "") ?? [];
  return id && stillOpen(now - Number(at)) ? { id: id === "nova" ? null : id, at: Number(at) } : null;
}

/** The first words of an answer, for a line of the page. */
export const firstLine = (content: string) => withoutBold(content.trim().split("\n", 1)[0]).slice(0, 140);

/** What a person may write, where a page invites them to. */
export const EXAMPLE = "Me lembra de ligar para o dentista amanhã às 9h";
/** The same, in a conversation that has not begun. */
export const EXAMPLES = [EXAMPLE, "Gastei 10 no café, pix", "O que tem para hoje?"];

/** Longest message the assistant takes. */
export const MESSAGE_MAX = 4000;

/** Asks the route of the conversation. Null: nobody is signed in any more. Throws when there was no usable answer. */
export async function askTalk<T>(address: string, init?: RequestInit): Promise<{ ok: boolean; body: T & { error?: string } } | null> {
  const response = await fetch(address, { ...init, redirect: "manual", cache: "no-store" });
  if (response.type === "opaqueredirect") {
    window.location.reload(); // to the sign-in
    return null;
  }
  return { ok: response.ok, body: (await response.json()) as T & { error?: string } };
}
