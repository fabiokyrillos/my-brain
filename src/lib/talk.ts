/** The conversation as the browser gets it: words already written, and what each "Desfazer" needs. */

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

export type Talk = {
  id: string | null;
  member: string;
  messages: Shown[];
  /** Older messages exist and are not here. */
  more: boolean;
  /** The last message is the person's, and its answer may still come. */
  waiting: boolean;
  /** When it was read, by the server's clock. */
  at: number;
};

export type Earlier = { conversations: { id: string; day: string; time: string; messages: Shown[]; more: boolean }[]; next: string | null };

/** The first words of an answer, for a line of the page. */
export const firstLine = (content: string) => content.trim().split("\n", 1)[0].slice(0, 140);

/** What a person may write, where a page invites them to. */
export const EXAMPLE = "me lembra de ligar para o dentista amanhã às 9h";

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
