/** The conversation as the browser gets it: words already written, and what each "Desfazer" needs. No imports: the tests run it alone. */

/** Which action takes back what the assistant did: `UNDO`, in `src/components/messages.tsx`. */
export type Undo = "entry" | "reminder" | "transaction" | "plan" | "house" | "us" | "removed";

export type Card =
  /** What the assistant did, in one line, with "Desfazer". `fields`: what the action needs to find it. */
  | { is: "done"; text: string; href?: string; undo: Undo; fields: Record<string, string | number> }
  /** What is left of it once it was undone. */
  | { is: "gone"; text: string }
  /** A reminder it proposes, waiting for the person's word. */
  | { is: "ask"; id: string; title: string; when: string };

export type Shown = { id: string; role: "user" | "assistant"; content: string; cards: Card[]; sources: { id: string; text: string }[] };

/** One conversation, whole. */
export type Talk = {
  id: string;
  title: string;
  messages: Shown[];
  /** Older messages exist and are not here. */
  more: boolean;
  /** The last message is the person's, and its answer may still come. */
  waiting: boolean;
  /** When it was read, by the server's clock. */
  at: number;
};

/** The conversation used last. `ago`: how long ago its last message was, in milliseconds, when it was read. */
export type LastTalk = { id: string; title: string; ago: number; waiting: boolean; answer: Answer | null };
export type Answer = { id: string; content: string };

/** What every answer of the server says. `open`: the conversation asked for, or null when it is a new one. */
export type Reading = { member: string; at: number; open: Talk | null; last: LastTalk | null };

/** Some of the member's conversations, newest first, for the list. `next`: where the following ones begin. */
export type TalkPage = { talks: { id: string; title: string; day: string; time: string; count: number }[]; next: string | null };

/** How long a conversation stays open after its last message, or after the person chose it. Later, a new one begins. */
export const OPEN_FOR = 30 * 60 * 1000;
export const stillOpen = (ago: number) => ago <= OPEN_FOR;

const TITLE = 60;
/** The title of a conversation: the first thing the person wrote in it, cut to one line. */
export function titleOf(text: string) {
  const line = text.replace(/\s+/g, " ").trim();
  const letters = [...line];
  if (letters.length <= TITLE) return line;
  const cut = letters.slice(0, TITLE).join("");
  // Between two words, unless the last one is most of it.
  const space = letters[TITLE] === " " ? cut.length : cut.lastIndexOf(" ");
  return `${cut.slice(0, space > TITLE / 2 ? space : cut.length).trimEnd()}…`;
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
export const firstLine = (content: string) => content.trim().split("\n", 1)[0].slice(0, 140);

/** What a person may write, where a page invites them to. */
export const EXAMPLE = "me lembra de ligar para o dentista amanhã às 9h";
/** The same, in a conversation that has not begun. */
export const EXAMPLES = [EXAMPLE, "gastei 10 no café, pix", "o que tem para hoje?"];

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
