/** The conversation as the browser gets it: words already written, and what each "Desfazer" needs. No imports: the tests run it alone. */

/** Which action takes back what the assistant did: `UNDO`, in `src/components/messages.tsx`. */
export type Undo = "entry" | "reminder" | "transaction" | "plan" | "house" | "us" | "removed" | "suggestion";

export type Card =
  /** What the assistant did, with "Desfazer", unless `undo` is null. `fields`: what the action needs to find it; `lines`: what else is said of it, under `text`; `amount`: of a purchase or an income; `edit`: the transaction that "Editar" opens. */
  | { is: "done"; text: string; lines?: string[]; amount?: string; href?: string; edit?: string; undo: Undo | null; fields: Record<string, string | number>; files?: number }
  /** What is left of it once it was undone. */
  | { is: "gone"; text: string }
  /** A reminder it proposes, waiting for the person's word. */
  | { is: "ask"; id: string; title: string; when: string };

/** `at`: when it was said. `about`: what the page was that a person's message was sent from. `page`: where the figures of an answer are, when they are those of one page of the app. */
export type Shown = { id: string; role: "user" | "assistant"; content: string; at: string; about: string | null; cards: Card[]; sources: { id: string; text: string; files: number }[]; page: { text: string; href: string } | null };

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

/** One conversation of the list. `day`: "hoje", "ontem" or the date. */
export type TalkLine = { id: string; title: string; day: string; time: string; count: number };
/** Some of the member's conversations, newest first, for the list. `next`: where the following ones begin. */
export type TalkPage = { talks: TalkLine[]; next: string | null };
/** One that has the words searched for. `piece`: what the newest message with them says around them, null when only the title has them; `at`: when that message was said. */
export type FoundTalk = TalkLine & { piece: string | null; at: string | null };
/** `count`: how many have them, up to `FOUND_MAX`; of them, only the newest are in `talks`. */
export type FoundTalks = { talks: FoundTalk[]; count: number };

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

/** A title that a person writes, in one line. */
export const writtenTitle = (text: string) => text.replace(/\s+/g, " ").trim();
/** Why such a title is not accepted, or null. It is measured as `titleOf` does, so a title that the app cut may be saved as it is shown. */
export const titleProblem = (text: string) => ([...writtenTitle(text).replace(/…$/, "").trimEnd()].length > TITLE ? `O título tem até ${TITLE} letras.` : null);

/** What the search takes: the function of the database finds nothing under two characters, and says at most so many. */
export const searches = (words: string) => [...words.trim()].length >= 2;
export const FOUND_SHOWN = 20;
export const FOUND_MAX = 50;
/** The line above what was found. */
export function foundWords(count: number, words: string) {
  const said = `com “${words.trim()}”`;
  if (count === 0) return `Nenhuma conversa ${said}.`;
  return count === 1 ? `1 conversa ${said}` : `${count} conversas ${count >= FOUND_MAX ? "ou mais " : ""}${said}`;
}

const [WITH, WITHOUT] = ["áàâãäéèêëíìîïóòôõöúùûüçñ", "aaaaaeeeeiiiiooooouuuucn"];
/** One character as the database compares it (`public.fold`): one stays one, so a place in the text is the same in both. */
const plain = (character: string) => {
  const small = character.toLowerCase();
  const at = WITH.indexOf(small);
  return at < 0 || [...small].length !== 1 ? small : WITHOUT[at];
};
const LEAD = 16;
/**
 * The piece of a message that a search found, in parts, those that are the words in bold: found again as the search
 * compares. The asterisks that made a figure bold in the answer are left out, unless they are what was searched for.
 * Little is left before the first of them, or on a narrow screen the two lines of a piece end before it.
 */
export function wordParts(piece: string, words: string): { text: string; bold: boolean }[] {
  // Cut, it may have one of a pair without the other.
  const line = words.includes("*") ? piece : /^…|…$/.test(piece) ? piece.replaceAll("**", "") : withoutBold(piece);
  const letters = [...line];
  const [text, needle] = [letters.map(plain), [...writtenTitle(words)].map(plain)];
  const parts: { text: string; bold: boolean }[] = [];
  let from = 0;
  const add = (to: number, bold: boolean) => {
    if (to > from) parts.push({ text: letters.slice(from, to).join(""), bold });
    from = to;
  };
  for (let i = 0; needle.length > 0 && i + needle.length <= text.length; ) {
    if (!needle.every((c, n) => text[i + n] === c)) i++;
    else {
      add(i, false);
      add((i += needle.length), true);
    }
  }
  add(letters.length, false);
  const lead = [...parts[0]?.text ?? ""];
  if (parts.length > 1 && !parts[0].bold && lead.length > LEAD + 1) {
    const end = lead.slice(-LEAD).join(""), space = end.trimEnd().indexOf(" ");
    parts[0].text = `…${lead.at(-LEAD - 1) === " " ? end : end.slice(space + 1)}`;
  }
  return parts;
}

/** What deleting a conversation says while the second press is awaited. */
export const deletedWords = (count: number) => `${count === 1 ? "A mensagem some" : `As ${count} mensagens somem`}. O que ela guardou no app continua.`;
export const NOT_YET = "Espere a resposta chegar para excluir.";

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

/** An amount is one word: no line ends after its "R$", nor after its sign. The number may be in bold, or all of it. */
export const wholeAmounts = (text: string) => text.replace(/(?:([-−+]) ?)?R\$\s?(?=(?:\*\*)?-?\d)/g, (_, sign?: string) => `${sign ? `${sign}\u2060` : ""}R$\u00a0`);

/** An answer in paragraphs and lists, in its order. An item keeps the number that it was given, by which the person may choose it; `mark`: null when it has none. */
export type Piece = { items: null; text: string } | { items: { mark: string | null; text: string }[] };
const ITEM = /^\s*(?:[-–•·*]|(\d{1,2}[.)]))\s+(?=\S)/;
export function piecesOf(answer: string): Piece[] {
  const pieces: Piece[] = [];
  for (const paragraph of answer.split(/\n\s*\n/)) {
    let open: Piece | null = null;
    for (const line of paragraph.split("\n")) {
      const item = ITEM.exec(line);
      const text = item ? line.slice(item[0].length) : line;
      if (item) {
        if (!open?.items) pieces.push((open = { items: [] }));
        open.items.push({ mark: item[1] ?? null, text });
      } else if (open && !open.items) open.text += `\n${text}`;
      // What goes on under an item is still of it.
      else if (open?.items && /^\s+\S/.test(line)) open.items[open.items.length - 1].text += `\n${text.trim()}`;
      else pieces.push((open = { items: null, text }));
    }
  }
  return pieces;
}

/** What a conversation is about, as a person reads it: "Finanças" opens at "Resumo", which goes without saying. */
export const saidAbout = (words: string) => words.replace(/^Finanças, Resumo(?=,|$)/, "Finanças");

/** The name of a button that opens the conversation, with what goes on in it. `idle`: when nothing does. */
export function buttonName(unseen: number, working: boolean, idle: string) {
  const says = [unseen > 0 ? `${unseen} ${unseen === 1 ? "resposta nova" : "respostas novas"}` : null, working ? "respondendo" : null].filter(Boolean);
  return says.length > 0 ? `Conversa, ${says.join(", ")}` : idle;
}

const PAUSE = 30 * 60 * 1000;
/** Whether the time stands before a message: the first one, one after a pause, or one of another day. `day`: its local date. */
export const saysWhen = (m: { at: number; day: string }, before: { at: number; day: string } | null) => !before || m.at - before.at > PAUSE || m.day !== before.day;

type Timed = { at: number; day: string; role: "user" | "assistant"; about: string | null };
/** What stands over each message: whether its time does, and what it is about, said again only when that changed since the person's message before it. */
export function headsOf(messages: Timed[]): { time: boolean; about: string | null }[] {
  let last: string | null = null;
  return messages.map((m, i) => {
    const changed = m.role === "user" && m.about !== last;
    if (m.role === "user") last = m.about;
    return { time: changed || saysWhen(m, messages[i - 1] ?? null), about: changed ? m.about : null };
  });
}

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
