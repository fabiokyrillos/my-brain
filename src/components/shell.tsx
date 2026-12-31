"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, createContext, startTransition, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { type Answer, type LastTalk, MESSAGE_MAX, NOT_YET, OPEN_COOKIE, OPEN_FOR, type Reading, type Talk, askTalk, openCookie, readOpenCookie, stillOpen } from "@/lib/talk";
import { type About, type Where, whereOf } from "@/lib/talk-about";
import { COMPUTER } from "@/lib/computer";
import { forget } from "@/lib/tab-memory";
import { DEFAULT_TIMEZONE } from "@/lib/time";
import { OFFLINE } from "./done-line";
import { leavePane, usePane } from "./pane";
import { type Layer, hand, lay, lift, moved as changed, watchBack } from "./over";
import { trod, watchTrail } from "./trail";
import { type Aim, TalkPanel, UNREAD } from "./talk-panel";

/**
 * The conversations, mounted once above every page: the one that is open, what is being typed, the answers under way,
 * those not seen yet, and whether the panel is in view. A page has no part in it, so a change of page takes nothing away.
 */

type How = {
  /** To write in the field, or to read the newest answer. */
  to: "write" | "read";
  /** What the field starts with, when nothing is being typed. */
  text?: string;
  /** What was pressed: the keyboard goes back to it. */
  from?: HTMLElement | null;
  /** The conversation to open. Without it, see `choose`. */
  conversation?: string;
  /** A new one, whichever was in use. */
  fresh?: boolean;
};

/** An answer that arrived and was not seen, and the conversation it is in. */
type Unseen = Answer & { conversation: string };
/** What the panel shows. `key`: one for each time a conversation is opened, as a new one has no id until it is stored. */
export type Place = { key: number; id: string | null };
/** A message on its way. `after`: the person's message before it; `at`: when it was sent; `about`: what it was said to be about. */
export type Sending = { key: number; conversation: string | null; text: string; after: string | null; at: number; about: string | null };
/** A conversation whose subject was taken away. */
type Bare = Place;
const isBare = (bare: Bare[], { key, id }: Place) => bare.some((b) => b.key === key || (id !== null && b.id === id));

type Shell = {
  open: (how: How) => void;
  close: () => void;
  /** Said by a button "Conversa" that goes away with the focus on it: that of the page that takes the place of its own has it then. */
  gone: () => void;
  /** In view: the sheet of a phone or the panel of a computer. */
  shown: boolean;
  /** An answer is under way, in any conversation. */
  working: boolean;
  /** The newest answer that arrived and was not seen, and how many there are. */
  news: Unseen | null;
  unseen: number;
  /** The conversation used last. */
  last: LastTalk | null;
  /** How many things wait behind the bell. */
  pending: number;
};

const Shared = createContext<Shell>({ open: () => {}, close: () => {}, gone: () => {}, shown: false, working: false, news: null, unseen: 0, last: null, pending: 0 });
export const useTalk = () => useContext(Shared);

const Receive = createContext<(reading: Reading | null, failed: boolean) => void>(() => {});
/** The conversations as the server read them for this rendering: every save of a page brings a newer reading. `failed`: when they could not be read. */
export function TakeTalk({ reading, failed }: { reading: Reading | null; failed?: number }) {
  const receive = useContext(Receive);
  useEffect(() => receive(reading, failed !== undefined), [reading, failed, receive]);
  return null;
}

type Known = { name: string | null; works: boolean };
const Name = createContext<Known & { take: (known: Known) => void }>({ name: null, works: false, take: () => {} });
/** The member's name, for what a page shows before it is read. Null until the frame has it. */
export const useMemberName = () => useContext(Name).name;
/** Whether the member has a company, or something of work. */
export const useWorks = () => useContext(Name).works;
export function TakeName({ name, works }: Known) {
  const { take } = useContext(Name);
  useEffect(() => take({ name, works }), [name, works, take]);
  return null;
}

const Count = createContext<(count: number | null, at: number) => void>(() => {});
/** The same for what waits behind the bell, which every page counts. */
export function TakePending({ count, at }: { count: number | null; at: number }) {
  const receive = useContext(Count);
  useEffect(() => receive(count, at), [count, at, receive]);
  return null;
}

const watchWidth = (changed: () => void) => {
  const query = matchMedia(COMPUTER);
  query.addEventListener("change", changed);
  return () => query.removeEventListener("change", changed);
};

/** What the browser keeps for this tab. It may refuse (private windows): the conversation then only forgets sooner. */
const DRAFT = "conversa";
const SEEN = "conversa-vista";
const keep = (key: string, value: string | null) => {
  try {
    if (value === null) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, value);
  } catch {}
};
const kept = (key: string) => {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
};
const keptDraft = (member: string) => {
  try {
    const { m, t } = JSON.parse(kept(DRAFT) ?? "{}") as { m?: string; t?: string };
    return m === member && typeof t === "string" ? t : "";
  } catch {
    return "";
  }
};

/** The answers seen, by id, and those not seen: kept for a reload. */
type Marks = { seen: string[]; unseen: Unseen[] };
const keptMarks = (member: string): Marks | null => {
  try {
    const { m, seen, unseen } = JSON.parse(kept(SEEN) ?? "{}") as { m?: string } & Partial<Marks>;
    return m === member && Array.isArray(seen) && Array.isArray(unseen) ? { seen, unseen } : null;
  } catch {
    return null;
  }
};
const isKnown = (marks: Marks, id: string) => marks.seen.includes(id) || marks.unseen.some((u) => u.id === id);
const withAnswer = (marks: Marks, conversation: string, answer: Answer | null | undefined): Marks =>
  !answer || isKnown(marks, answer.id) ? marks : { ...marks, unseen: [...marks.unseen.filter((u) => u.conversation !== conversation), { conversation, id: answer.id, content: answer.content }] };
const withSeen = (marks: Marks, conversation: string): Marks => ({
  seen: [...marks.seen, ...marks.unseen.filter((u) => u.conversation === conversation).map((u) => u.id)].slice(-200),
  unseen: marks.unseen.filter((u) => u.conversation !== conversation),
});

const lastSaid = (talk: Talk | null | undefined) => talk?.messages.findLast((m) => m.role === "user") ?? null;
/** Counted once for each message: the server's clock is not this one, and each reading takes its own time to come. */
function stillAsked(talk: Talk, had: Held["asked"]): Held["asked"] {
  const said = talk.waiting ? lastSaid(talk) : null;
  if (!said) return null;
  return had?.id === said.id ? had : { id: said.id, at: Date.now() - Math.max(0, talk.at - Date.parse(said.at)) };
}

const inSight = (e: HTMLElement | null) => Boolean(e?.isConnected && e !== document.body && e.checkVisibility());
/** The button "Conversa" of the page that is there: on a computer each page has its own, also while it is on its way. */
const talkButton = () => [...document.querySelectorAll<HTMLElement>("[data-talks]")].find(inSight);
const page = () => document.getElementById("conteudo");

type Held = {
  /** Null until the server's first reading. */
  member: string | null;
  timezone: string;
  place: Place;
  /** The open conversation, once it was read. */
  talk: Talk | null;
  /** The message in it whose answer was still under way when it was read, and when that one was sent, by this clock. */
  asked: { id: string; at: number } | null;
  /** It could not be read. */
  failed: boolean;
  last: LastTalk | null;
  /** When `last` was read: by the server's clock, and by this one. */
  lastAt: number;
  lastHere: number;
  sends: Sending[];
  marks: Marks;
};
const NOTHING: Held = { member: null, timezone: DEFAULT_TIMEZONE, place: { key: 0, id: null }, talk: null, asked: null, failed: false, last: null, lastAt: 0, lastHere: 0, sends: [], marks: { seen: [], unseen: [] } };
/** The message on its way in what the panel shows. */
const sendingIn = ({ sends, place }: Held) => sends.find((s) => s.key === place.key || (s.conversation !== null && s.conversation === place.id)) ?? null;

/** Reads a conversation ("ultima": the one used last; null: none) and what is known of the last one. Null when it could not. */
const ask = async (which: string | null) => {
  const got = await askTalk<Reading>(`/api/conversa?conversa=${which ?? ""}`).catch(() => null);
  return got?.ok ? got.body : null;
};

/** Renames or deletes one. Its answer, or `error`, in words. */
async function changeTalk<T extends object>(method: "PATCH" | "DELETE", body: object): Promise<T | { error: string }> {
  const got = await askTalk<T>("/api/conversa", { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
  if (!got) return { error: OFFLINE };
  return got.ok ? got.body : { error: got.body.error ?? OFFLINE };
}

export function ShellProvider({ docked: first, children }: { docked: boolean; children: React.ReactNode }) {
  const router = useRouter();
  const signedOut = usePathname() === "/login";
  const wide = useSyncExternalStore(watchWidth, () => matchMedia(COMPUTER).matches, () => true);

  /** What is shown, and the same for the handlers, which may run many at a time and must read what the last one left. */
  const [state, setState] = useState(NOTHING);
  const held = useRef(NOTHING);
  const hold = useCallback((change: Partial<Held>) => {
    held.current = { ...held.current, ...change };
    setState(held.current);
  }, []);
  const { member, place, talk, last, sends, marks } = state;

  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [example, setExample] = useState("");
  const [docked, setDocked] = useState(first);
  const [sheet, setSheet] = useState(false);
  const [list, setList] = useState(false);
  const [pending, setPending] = useState({ count: 0, at: 0 });
  /** The page, when it may be what a conversation is about; what the server said of each, by what was asked; and the conversations that go without. */
  const [where, setWhere] = useState<Where | null>(null);
  const [abouts, setAbouts] = useState<Record<string, About | null>>({});
  const [bare, setBare] = useState<Bare[]>([]);

  // Something else has its place beside a list: it waits underneath, and what is answered meanwhile was not seen.
  const covered = usePane();
  const shown = !signedOut && (sheet || (docked && wide && !covered));
  /** The conversation in view: an answer that arrives in it is seen. */
  const inView = shown && !list ? place.id : null;
  useEffect(() => {
    const { marks } = held.current;
    if (inView !== null && marks.unseen.some((u) => u.conversation === inView)) hold({ marks: withSeen(marks, inView) });
  }, [inView, marks, hold]);
  const waitingToBeSeen = useMemo(() => marks.unseen.filter((u) => u.conversation !== inView), [marks, inView]);
  const news = waitingToBeSeen.at(-1) ?? null;
  const unseen = waitingToBeSeen.length;
  const sending = sendingIn(state);
  const working = sends.length > 0 || Boolean(talk?.waiting || last?.waiting);

  // What the next message is about: the page under the conversation, or beside it, in the words of the server.
  const asks = where && member !== null ? JSON.stringify({ where }) : null;
  useEffect(() => {
    if (!shown || !asks) return;
    let gone = false;
    askTalk<{ about: About | null }>("/api/conversa/sobre", { method: "POST", headers: { "content-type": "application/json" }, body: asks })
      .catch(() => null)
      .then((got) => {
        if (!gone) setAbouts((had) => ({ ...had, [asks]: got?.ok ? got.body.about : null }));
      });
    return () => {
      gone = true;
    };
  }, [shown, asks]);
  const without = isBare(bare, place);
  /** Undefined while the server has not said. */
  const about = !asks || without ? null : abouts[asks];
  /** What is sent is what is said: with no words over the field, nothing of the page goes. */
  const sentWhere = about ? where : null;
  const sentAbout = about?.words ?? null;

  /** What the handlers read without being made again. */
  const now = useRef({ sheet, shown });
  useEffect(() => {
    now.current = { sheet, shown };
  });

  // Which conversation is open -------------------------------------------------------------------------------------

  const keys = useRef(0);
  /** When the open one was used: chosen, written in, or answered. */
  const used = useRef(0);
  const stay = useCallback((id: string | null, at = Date.now()) => {
    used.current = at;
    document.cookie = `${OPEN_COOKIE}=${openCookie(id, at)}; path=/; max-age=${Math.max(0, Math.round((at + OPEN_FOR - Date.now()) / 1000))}; samesite=lax`;
  }, []);

  /** Takes a reading in. Of two of the same conversation, the later one stays. Another member's starts everything again. */
  const take = useCallback(
    (next: Reading) => {
      const was = held.current;
      if (was.member !== next.member) {
        const kept = readOpenCookie(document.cookie.match(new RegExp(`(?:^|; )${OPEN_COOKIE}=([^;]*)`))?.[1], Date.now());
        if (next.open && !kept) stay(next.open.id, Date.now() - (next.last?.ago ?? 0));
        else used.current = kept?.at ?? Date.now();
        hold({
          ...NOTHING,
          member: next.member,
          timezone: next.timezone,
          place: { key: ++keys.current, id: next.open?.id ?? null },
          marks: keptMarks(next.member) ?? { seen: next.last?.answer ? [next.last.answer.id] : [], unseen: [] },
        });
        setAbouts({});
        setBare([]);
        setDraft((typed) => typed || keptDraft(next.member));
      }
      const { place, talk, last, lastAt, marks } = held.current;
      if (next.open && next.open.id === place.id && !(talk?.id === place.id && talk.at > next.open.at)) hold({ talk: next.open, asked: stillAsked(next.open, held.current.asked), failed: false });
      if (next.at < lastAt) return;
      // The last one was deleted, and one said before it is the last now: its answer is no news.
      const before = last && next.last && next.last.id !== last.id && next.at - next.last.ago < lastAt - last.ago && next.last.answer;
      const known = before && !isKnown(marks, before.id) ? { ...marks, seen: [...marks.seen, before.id] } : marks;
      hold({ last: next.last, lastAt: next.at, lastHere: Date.now(), marks: next.last ? withAnswer(known, next.last.id, next.last.answer) : marks });
    },
    [hold, stay],
  );

  /**
   * The page under the conversation is read again after an answer. A navigation throws a refresh under way away, so it is
   * owed until the server's own reading, newer than that answer, comes back.
   */
  const owed = useRef<number | null>(null);
  const renew = useCallback(
    (at: number) => {
      owed.current = at;
      startTransition(() => router.refresh());
    },
    [router],
  );

  /** Reads the open conversation, unless another was opened meanwhile. */
  const load = useCallback(
    async (id: string) => {
      const read = await ask(id);
      if (read) take(read);
      else if (held.current.place.id === id && !held.current.talk) hold({ failed: true });
    },
    [take, hold],
  );
  const receive = useCallback(
    (next: Reading | null, failed: boolean) => {
      // What was read before stays: only a panel that has nothing to show says that it could not be read.
      if (failed && held.current.member === null) hold({ failed: true });
      if (!next) return;
      if (owed.current !== null && next.at > owed.current) owed.current = null;
      take(next);
      // The page was asked for before another conversation was opened, or after the device forgot which one is.
      const { place, talk } = held.current;
      if (place.id && next.open?.id !== place.id && (!talk || next.at > talk.at)) load(place.id);
    },
    [take, load, hold],
  );

  const counted = useCallback((count: number | null, at: number) => setPending((had) => (count === null ? { count: 0, at: 0 } : at < had.at ? had : { count, at })), []);

  const go = useCallback(
    (id: string) => {
      const { place, talk } = held.current;
      stay(id);
      if (place.id === id && talk) return;
      setError(null);
      hold({ place: place.id === id ? place : { key: ++keys.current, id }, talk: null, failed: false });
      load(id);
    },
    [hold, load, stay],
  );
  /** Reads again what could not be read: the open conversation, or, when nothing was ever read, what the server reads with the page. */
  const retry = () => {
    if (held.current.member !== null) return place.id ? go(place.id) : undefined;
    hold({ failed: false });
    startTransition(() => router.refresh());
  };
  /** A new one: nothing is stored until something is sent. */
  const begin = useCallback(() => {
    stay(null);
    if (held.current.place.id === null && !sendingIn(held.current)) return;
    setError(null);
    hold({ place: { key: ++keys.current, id: null }, talk: null, failed: false });
  }, [hold, stay]);

  // One conversation changed, by its pencil ---------------------------------------------------------------------------

  /** Gives it the title that was written. Answers with the title as it is shown now, or with why it could not. */
  const rename = useCallback(
    async (id: string, written: string) => {
      const got = await changeTalk<Reading & { title: string }>("PATCH", { conversation: id, title: written });
      if ("error" in got) return got;
      take(got);
      // Of now, so that a reading asked for before does not bring the old one back.
      const { talk } = held.current;
      if (talk?.id === id) hold({ talk: { ...talk, title: got.title, at: Math.max(talk.at, got.at) } });
      renew(got.at);
      return { title: got.title };
    },
    [take, hold, renew],
  );
  /** Deletes it. Were it the open one, a new one takes its place, and the device forgets it. Answers with why it could not, or null. */
  const remove = useCallback(
    async (id: string) => {
      if (held.current.sends.some((s) => s.conversation === id)) return { error: NOT_YET };
      const got = await changeTalk<Reading>("DELETE", { conversation: id });
      if ("error" in got) return got;
      hold({ marks: withSeen(held.current.marks, id) });
      if (held.current.place.id === id) {
        begin();
        setList(false);
      }
      take(got);
      renew(got.at);
      return null;
    },
    [take, hold, renew, begin],
  );

  /** What opens when no conversation is named: where an answer is on its way; the one in use, or used last, for half an hour; or a new one. */
  const choose = useCallback(() => {
    const { member, last, lastHere, sends } = held.current;
    if (!member || sendingIn(held.current)) return;
    const sent = sends.at(-1);
    if (sent?.conversation) return go(sent.conversation);
    if (sent) return hold({ place: { key: sent.key, id: null }, talk: null, failed: false });
    if (last?.waiting) return go(last.id);
    if (stillOpen(Date.now() - used.current)) return;
    if (last && stillOpen(last.ago + Date.now() - lastHere)) go(last.id);
    else begin();
  }, [go, begin, hold]);
  /** The panel of a computer stays open for hours: when the person comes back to it, the same rule. */
  const comeBack = useCallback(() => {
    if (now.current.shown && !stillOpen(Date.now() - used.current)) choose();
  }, [choose]);
  useEffect(() => {
    const seen = () => document.visibilityState === "visible" && comeBack();
    document.addEventListener("visibilitychange", seen);
    return () => document.removeEventListener("visibilitychange", seen);
  }, [comeBack]);

  // What was said ---------------------------------------------------------------------------------------------------

  // An answer that this page did not ask for, or whose connection was lost, is looked for only while it may still come.
  const lookOut = !signedOut && Boolean((talk?.waiting && !sending) || (last?.waiting && sends.length === 0));
  useEffect(() => {
    if (!lookOut) return;
    const timer = setInterval(async () => {
      const read = await ask(held.current.place.id);
      if (!read) return;
      const fresh = read.last?.answer && !isKnown(held.current.marks, read.last.answer.id);
      take(read);
      if (fresh) renew(read.at);
    }, 3000);
    return () => clearInterval(timer);
  }, [lookOut, take, renew]);

  const send = useCallback(async () => {
    const text = draft.trim();
    const { member, place, talk, last, sends } = held.current;
    if (text && !member && held.current.failed) return setError(UNREAD);
    if (!text || !member || (place.id && !talk) || sendingIn(held.current)) return;
    if (text.length > MESSAGE_MAX) return setError(`Mensagem longa demais (até ${MESSAGE_MAX.toLocaleString("pt-BR")} caracteres).`);
    const mine: Sending = { key: place.key, conversation: place.id, text, after: lastSaid(talk)?.id ?? null, at: Date.now(), about: sentAbout };
    hold({ sends: [...sends, mine] });
    stay(place.id);
    setError(null);
    setDraft("");
    setExample("");

    /** It is stored: its conversation has an id now, and is still the open one or not. */
    const stored = (read: Reading) => {
      const { place, marks } = held.current;
      if (read.open) {
        const { id } = read.open;
        setBare((had) => had.map((b) => (b.key === mine.key ? { ...b, id } : b)));
        if (place.key === mine.key && place.id === null) hold({ place: { ...place, id: read.open.id } });
        if (held.current.place.id === read.open.id) stay(read.open.id);
        const latest = read.open.messages.at(-1);
        if (latest?.role === "assistant") hold({ marks: withAnswer(marks, read.open.id, latest) });
      }
      take(read);
      renew(read.at);
    };
    /** Not stored: what was typed goes back to the field, before what was typed since. */
    const giveBack = (why: string) => {
      setError(why);
      setDraft((typed) => (typed ? `${text}\n${typed}` : text));
    };
    try {
      const got = await askTalk<Reading>("/api/conversa", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text, conversation: place.id, where: sentWhere }) });
      if (!got) return;
      if (got.ok) stored(got.body);
      // Stored, and only its answer could not be read: looked for as when the connection is lost.
      else if ("stored" in got.body) throw new Error("the answer could not be read");
      else giveBack(got.body.error ?? OFFLINE);
    } catch {
      // The connection was lost, not the message, perhaps: the server says whether it has it.
      await new Promise((done) => setTimeout(done, 1500));
      const read = await ask(place.id ?? "ultima");
      const said = lastSaid(read?.open);
      if (read && said?.content === text && said.id !== mine.after && (place.id || read.open?.id !== last?.id)) stored(read);
      else giveBack(read ? OFFLINE : "Perdi a conexão. Antes de enviar de novo, veja se a mensagem aparece aqui.");
    } finally {
      hold({ sends: held.current.sends.filter((s) => s !== mine) });
    }
  }, [draft, sentWhere, sentAbout, hold, stay, take, renew]);

  // What is being typed, and which answers were seen, are kept for a reload.
  useEffect(() => {
    if (member) keep(DRAFT, draft && draft !== example ? JSON.stringify({ m: member, t: draft }) : null);
  }, [draft, example, member]);
  useEffect(() => {
    if (member) keep(SEEN, JSON.stringify({ m: member, ...marks }));
  }, [marks, member]);

  // In view or not --------------------------------------------------------------------------------------------------

  const panel = useRef<Aim>(null);
  /** What was pressed to open it, and on which page. */
  const opener = useRef<{ from: HTMLElement | null; path: string }>({ from: null, path: "" });
  /** Over a page of a phone, "back" puts the sheet away and not the page. */
  const layer = useRef<Layer | null>(null);

  const giveFocusBack = () => {
    const { from, path } = opener.current;
    opener.current = { from: null, path: "" };
    const had = inSight(from) ? from : null;
    // On another page than the one it was opened on, what was pressed there means nothing.
    const at = (path === location.pathname ? had : null) ?? talkButton() ?? had ?? page();
    at?.focus({ preventScroll: true });
  };
  /** Once what takes its place is there: a page that arrives replaces all that stood for it while it was on its way, the button too. */
  const gone = useCallback(
    () =>
      queueMicrotask(() => {
        const at = document.activeElement;
        if (!at || at === document.body) (talkButton() ?? page())?.focus({ preventScroll: true });
      }),
    [],
  );
  const dropEntry = () => {
    lift(layer.current);
    layer.current = null;
  };
  const remember = (open: boolean) => {
    setDocked(open);
    document.cookie = `conversa=${open ? 1 : 0}; path=/; max-age=31536000; samesite=lax`;
  };

  const openNow = useCallback(({ to, text, from, conversation, fresh }: How) => {
    opener.current = { from: from ?? (document.activeElement as HTMLElement | null), path: location.pathname };
    const had = now.current.shown;
    // An answer that was not seen opens its own conversation; so does one on its way. The panel that is open stays as it is.
    const asked = conversation ?? (!fresh && (to === "read" || !had) ? held.current.marks.unseen.at(-1)?.conversation : undefined);
    // At once, inside the press: a phone only brings its keyboard for a field that takes the focus there.
    flushSync(() => {
      setList(false);
      if (asked) go(asked);
      else if (fresh) begin();
      else if (!had) choose();
      if (text) {
        // In the place of an example that nobody touched, and never of what the person typed.
        setDraft((typed) => (typed && typed !== example ? typed : text));
        setExample(text);
      }
      if (matchMedia(COMPUTER).matches) remember(true);
      else setSheet(true);
    });
    if (!matchMedia(COMPUTER).matches && !layer.current) {
      const shut = () => {
        dropEntry();
        flushSync(() => {
          setSheet(false);
          setBare([]);
        });
        giveFocusBack();
      };
      layer.current = { leave: (then) => (then ?? shut)(), shut, follows: true };
      lay(layer.current);
    }
    panel.current?.aim(to, { typed: Boolean(text), whole: to === "read" || Boolean(asked) });
  }, [go, choose, begin, example]);
  const open = useCallback((how: How) => leavePane(() => openNow(how)), [openNow]);

  /** Inside the panel: another conversation (`at`: at the message of that moment, when it is shown), a new one, or an example in the field. */
  const turnTo = useCallback(
    (id: string | null, at: string | null = null) => {
      flushSync(() => {
        setList(false);
        if (id) go(id);
        else begin();
      });
      panel.current?.aim(id ? "read" : "write", { at });
    },
    [go, begin],
  );
  const fill = (text: string) => {
    flushSync(() => {
      setDraft(text);
      setExample(text);
    });
    panel.current?.aim("write", { typed: true });
  };

  const close = useCallback(() => {
    flushSync(() => {
      setSheet(false);
      if (matchMedia(COMPUTER).matches) remember(false);
      // An example nobody touched is not a draft.
      setDraft((typed) => (typed === example ? "" : typed));
      setExample("");
      setBare([]);
    });
    dropEntry();
    giveFocusBack();
  }, [example]);

  /** A link inside the conversation: on a phone the sheet goes away, and the page takes the place of its entry. */
  const leave = useCallback(() => {
    if (!now.current.sheet) return;
    hand(layer.current);
    layer.current = null;
    setSheet(false);
    setBare([]);
  }, []);

  useEffect(watchBack, []);
  useEffect(watchTrail, []);

  // A phone turned on its side, a window made wider: the sheet becomes the panel.
  useEffect(() => {
    if (!wide || !sheet) return;
    const timer = setTimeout(() => {
      setSheet(false);
      remember(true);
      dropEntry();
    });
    return () => clearTimeout(timer);
  }, [wide, sheet]);

  useEffect(() => {
    if (signedOut) return;
    const press = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== "j") return;
      e.preventDefault();
      if (document.querySelector("dialog:modal:not([data-talk])")) return;
      if (shown) close();
      else open({ to: "write" });
    };
    addEventListener("keydown", press);
    return () => removeEventListener("keydown", press);
  }, [signedOut, shown, open, close]);

  // The page changed ------------------------------------------------------------------------------------------------

  const moved = useCallback(
    (path: string, asked: boolean) => {
      trod();
      if (path === "/login") {
        hand(layer.current);
        layer.current = null;
        changed();
        owed.current = null;
        hold(NOTHING);
        setDraft("");
        setError(null);
        setList(false);
        setSheet(false);
        setAbouts({});
        setBare([]);
        keep(DRAFT, null);
        keep(SEEN, null);
        forget();
        document.cookie = `${OPEN_COOKIE}=; path=/; max-age=0; samesite=lax`;
        return;
      }
      if (owed.current !== null) startTransition(() => router.refresh());
      comeBack();
      // What was open over the page before goes with it, but for the conversation.
      changed();
      if (!asked) return;
      // After the router has taken over the browser's history.
      const timer = setTimeout(() => {
        const to = new URL(location.href);
        to.searchParams.delete("escrever");
        history.replaceState(null, "", to);
        open({ to: "write" });
      });
      return () => clearTimeout(timer);
    },
    [router, open, hold, comeBack],
  );

  const [known, setKnown] = useState<Known>({ name: null, works: false });
  const named = useMemo(() => ({ ...known, take: setKnown }), [known]);
  const shell = useMemo(() => ({ open, close, gone, shown, working, news, unseen, last, pending: pending.count }), [open, close, gone, shown, working, news, unseen, last, pending.count]);

  return (
    <Receive.Provider value={receive}>
      <Name.Provider value={named}>
      <Count.Provider value={counted}>
      <Shared.Provider value={shell}>
        <Suspense>
          <Address moved={moved} at={setWhere} />
        </Suspense>
        {children}
        {signedOut ? null : (
          <TalkPanel
            ref={panel}
            first={first}
            mode={sheet ? "sheet" : docked && wide && !covered ? "docked" : "away"}
            ready={member !== null}
            place={place}
            talk={talk}
            failed={state.failed}
            asked={state.asked?.at ?? null}
            timezone={state.timezone}
            sending={sending}
            about={about}
            unsaid={() => setBare((had) => [...had, place])}
            last={last}
            unseen={waitingToBeSeen}
            list={list}
            setList={setList}
            turnTo={turnTo}
            rename={rename}
            remove={remove}
            retry={retry}
            error={error}
            draft={draft}
            example={example}
            type={setDraft}
            fill={fill}
            send={send}
            close={close}
            leave={leave}
          />
        )}
      </Shared.Provider>
      </Count.Provider>
      </Name.Provider>
    </Receive.Provider>
  );
}

/** Tells when the address changed, and which page it is. `/?escrever=1` opens the conversation to write. */
function Address({ moved, at }: { moved: (path: string, asked: boolean) => (() => void) | void; at: (where: Where | null) => void }) {
  const path = usePathname();
  const search = useSearchParams();
  useEffect(() => at(whereOf(path, (name) => search.get(name) ?? "")), [path, search, at]);
  useEffect(() => moved(path, search.has("escrever")), [path, search, moved]);
  return null;
}

/** A control that opens the conversation from inside a page. */
export function OpenTalk({ to, text, conversation, fresh, label, className, children }: { to: How["to"]; text?: string; conversation?: string; fresh?: boolean; label?: string; className: string; children: React.ReactNode }) {
  const { open } = useTalk();
  return (
    <button type="button" aria-haspopup="dialog" aria-label={label} onClick={(e) => open({ to, text, conversation, fresh, from: e.currentTarget })} className={`${className}`}>
      {children}
    </button>
  );
}
