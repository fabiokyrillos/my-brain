"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, createContext, startTransition, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { MESSAGE_MAX, type Shown, type Talk, askTalk } from "@/lib/talk";
import { OFFLINE } from "./done-line";
import { TalkPanel } from "./talk-panel";

/**
 * The conversation, mounted once above every page: what was said, what is being typed, the answer under way, and whether
 * it is in view. A page has no part in it, so a change of page takes nothing away.
 */

type How = {
  /** To write in the field, or to read the newest answer. */
  to: "write" | "read";
  /** What the field starts with, when nothing is being typed. */
  text?: string;
  /** What was pressed: the keyboard goes back to it. */
  from?: HTMLElement | null;
};

type Shell = {
  open: (how: How) => void;
  close: () => void;
  /** In view: the sheet of a phone or the panel of a computer. */
  shown: boolean;
  /** An answer is under way. */
  working: boolean;
  /** An answer that arrived and was not seen. */
  news: Shown | null;
  /** The last answer of the conversation under way. */
  last: Shown | null;
  /** How many things wait behind the bell. */
  pending: number;
};

const Shared = createContext<Shell>({ open: () => {}, close: () => {}, shown: false, working: false, news: null, last: null, pending: 0 });
export const useTalk = () => useContext(Shared);

const Receive = createContext<(talk: Talk | null) => void>(() => {});
/** The conversation as the server read it for this rendering: every save of a page brings a newer one. */
export function TakeTalk({ talk }: { talk: Talk | null }) {
  const receive = useContext(Receive);
  useEffect(() => receive(talk), [talk, receive]);
  return null;
}

const Count = createContext<(count: number | null, at: number) => void>(() => {});
/** The same for what waits behind the bell, which every page counts. */
export function TakePending({ count, at }: { count: number | null; at: number }) {
  const receive = useContext(Count);
  useEffect(() => receive(count, at), [count, at, receive]);
  return null;
}

const WIDE = "(width >= 64rem)";
const watchWidth = (changed: () => void) => {
  const query = matchMedia(WIDE);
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

const lastAnswer = (talk: Talk | null) => talk?.messages.findLast((m) => m.role === "assistant") ?? null;

export function ShellProvider({ docked: first, children }: { docked: boolean; children: React.ReactNode }) {
  const router = useRouter();
  const signedOut = usePathname() === "/login";
  const wide = useSyncExternalStore(watchWidth, () => matchMedia(WIDE).matches, () => true);

  const [talk, setTalk] = useState<Talk | null>(null);
  const [sending, setSending] = useState<{ text: string; after: string | null } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [example, setExample] = useState("");
  const [seen, setSeen] = useState<string | null>(null);
  const [docked, setDocked] = useState(first);
  const [sheet, setSheet] = useState(false);
  const [pending, setPending] = useState({ count: 0, at: 0 });

  const shown = !signedOut && (sheet || (docked && wide));
  const latest = talk?.messages.at(-1);
  const news = talk && !shown && latest?.role === "assistant" && latest.id !== seen ? latest : null;
  const working = sending !== null || Boolean(talk?.waiting);

  /** What the handlers read without being made again. */
  const now = useRef({ talk, sheet, sending });
  useEffect(() => {
    now.current = { talk, sheet, sending };
  });

  // What was said ---------------------------------------------------------------------------------------------------

  /** Of two readings, the later one. Another member's starts everything again. */
  const take = useCallback((next: Talk | null) => {
    const { talk: old } = now.current;
    if (next && old?.member === next.member && old.at > next.at) return;
    if (next && old?.member !== next.member) {
      setSeen(kept(SEEN) ?? lastAnswer(next)?.id ?? null);
      setDraft((typed) => typed || keptDraft(next.member));
    }
    now.current.talk = next;
    setTalk(next);
  }, []);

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
  const receive = useCallback(
    (next: Talk | null) => {
      if (next && owed.current !== null && next.at > owed.current) owed.current = null;
      take(next);
    },
    [take],
  );

  const counted = useCallback((count: number | null, at: number) => setPending((had) => (count === null ? { count: 0, at: 0 } : at < had.at ? had : { count, at })), []);

  /** Reads the conversation; true when it could. */
  const look = useCallback(async () => {
    const got = await askTalk<{ talk: Talk | null }>("/api/conversa").catch(() => null);
    if (!got?.ok || !got.body.talk) return false;
    const before = lastAnswer(now.current.talk)?.id;
    take(got.body.talk);
    if (lastAnswer(got.body.talk)?.id !== before) renew(got.body.talk.at);
    return true;
  }, [take, renew]);

  // An answer that this page did not ask for, or whose connection was lost, is looked for only while it may still come.
  const lookOut = Boolean(talk?.waiting) && sending === null && !signedOut;
  useEffect(() => {
    if (!lookOut) return;
    const timer = setInterval(look, 3000);
    return () => clearInterval(timer);
  }, [lookOut, look]);

  const send = useCallback(async () => {
    const text = draft.trim();
    if (!text || now.current.sending) return;
    if (text.length > MESSAGE_MAX) return setError(`Mensagem longa demais (até ${MESSAGE_MAX.toLocaleString("pt-BR")} caracteres).`);
    const { talk: from } = now.current;
    const mine = from?.messages.findLast((m) => m.role === "user")?.id ?? null;
    now.current.sending = { text, after: mine };
    setSending({ text, after: mine });
    setError(null);
    setDraft("");
    setExample("");

    /** Not stored: what was typed goes back to the field, before what was typed since. */
    const giveBack = (why: string) => {
      setError(why);
      setDraft((typed) => (typed ? `${text}\n${typed}` : text));
    };
    try {
      const got = await askTalk<{ talk: Talk | null }>("/api/conversa", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text }) });
      if (!got) return;
      if (!got.ok) giveBack(got.body.error ?? OFFLINE);
      else if (got.body.talk) {
        take(got.body.talk);
        renew(got.body.talk.at);
      } else await look();
    } catch {
      // The connection was lost, not the message, perhaps: the server says whether it has it.
      await new Promise((done) => setTimeout(done, 1500));
      const read = await look();
      const last = now.current.talk?.messages.findLast((m) => m.role === "user");
      const stored = read && last && last.id !== mine && last.content === text;
      if (!stored) giveBack(read ? OFFLINE : "Perdi a conexão. Antes de enviar de novo, veja se a mensagem aparece aqui.");
    } finally {
      now.current.sending = null;
      setSending(null);
    }
  }, [draft, take, renew, look]);

  // What is being typed, and the last answer seen, are kept for a reload.
  const member = talk?.member;
  useEffect(() => {
    if (member) keep(DRAFT, draft && draft !== example ? JSON.stringify({ m: member, t: draft }) : null);
  }, [draft, example, member]);
  const answer = lastAnswer(talk)?.id ?? null;
  if (shown && answer && answer !== seen) setSeen(answer);
  useEffect(() => {
    if (seen) keep(SEEN, seen);
  }, [seen]);

  // In view or not --------------------------------------------------------------------------------------------------

  const panel = useRef<{ aim: (to: How["to"]) => void }>(null);
  const opener = useRef<HTMLElement | null>(null);
  /** The sheet has an entry of its own in the browser's history, so that "back" puts it away and not the page. */
  const entry = useRef<string | null>(null);
  const ours = useRef(false);

  const giveFocusBack = () => {
    const to = opener.current;
    opener.current = null;
    if (to?.isConnected) to.focus({ preventScroll: true });
  };
  const dropEntry = () => {
    if (entry.current === null) return;
    entry.current = null;
    ours.current = true;
    history.back();
  };
  const remember = (open: boolean) => {
    setDocked(open);
    document.cookie = `conversa=${open ? 1 : 0}; path=/; max-age=31536000; samesite=lax`;
  };

  const open = useCallback(({ to, text, from }: How) => {
    opener.current = from ?? (document.activeElement as HTMLElement | null);
    // At once, inside the press: a phone only brings its keyboard for a field that takes the focus there.
    flushSync(() => {
      if (text) {
        setDraft((typed) => typed || text);
        setExample(text);
      }
      if (matchMedia(WIDE).matches) remember(true);
      else setSheet(true);
    });
    if (!matchMedia(WIDE).matches && entry.current === null) {
      history.pushState(null, "");
      entry.current = location.href;
    }
    panel.current?.aim(to);
  }, []);

  const close = useCallback(() => {
    flushSync(() => {
      setSheet(false);
      if (matchMedia(WIDE).matches) remember(false);
      // An example nobody touched is not a draft.
      setDraft((typed) => (typed === example ? "" : typed));
      setExample("");
    });
    dropEntry();
    giveFocusBack();
  }, [example]);

  /** A link inside the conversation: on a phone the sheet goes away, and the page takes the place of its entry. */
  const leave = useCallback(() => {
    if (!now.current.sheet) return;
    entry.current = null;
    setSheet(false);
  }, []);

  useEffect(() => {
    // Before the router hears of it, which would take the same address for a navigation.
    const back = (e: PopStateEvent) => {
      if (ours.current) ours.current = false;
      else if (entry.current === null) return;
      else {
        if (location.href !== entry.current) {
          entry.current = null;
          return setSheet(false);
        }
        entry.current = null;
        flushSync(() => setSheet(false));
        giveFocusBack();
      }
      e.stopImmediatePropagation();
    };
    addEventListener("popstate", back, { capture: true });
    return () => removeEventListener("popstate", back, { capture: true });
  }, []);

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
      if (path === "/login") {
        now.current.talk = null;
        owed.current = null;
        setTalk(null);
        setDraft("");
        setError(null);
        setSeen(null);
        setSheet(false);
        keep(DRAFT, null);
        keep(SEEN, null);
        return;
      }
      if (owed.current !== null) startTransition(() => router.refresh());
      // The page came while the sheet was already open: "back" must still find the sheet's own entry.
      if (now.current.sheet && entry.current !== null && entry.current !== location.href) {
        history.pushState(null, "");
        entry.current = location.href;
      }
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
    [router, open],
  );

  const last = lastAnswer(talk);
  const shell = useMemo(() => ({ open, close, shown, working, news, last, pending: pending.count }), [open, close, shown, working, news, last, pending.count]);

  return (
    <Receive.Provider value={receive}>
      <Count.Provider value={counted}>
      <Shared.Provider value={shell}>
        <Suspense>
          <Address moved={moved} />
        </Suspense>
        {children}
        {signedOut ? null : (
          <TalkPanel
            ref={panel}
            first={first}
            mode={sheet ? "sheet" : docked && wide ? "docked" : "away"}
            talk={talk}
            sending={sending}
            error={error}
            draft={draft}
            example={example}
            type={setDraft}
            send={send}
            close={close}
            leave={leave}
          />
        )}
      </Shared.Provider>
      </Count.Provider>
    </Receive.Provider>
  );
}

/** Tells when the address changed. `/?escrever=1` opens the conversation to write. */
function Address({ moved }: { moved: (path: string, asked: boolean) => (() => void) | void }) {
  const path = usePathname();
  const search = useSearchParams();
  useEffect(() => moved(path, search.has("escrever")), [path, search, moved]);
  return null;
}

/** A control that opens the conversation from inside a page. */
export function OpenTalk({ to, text, className, children }: { to: How["to"]; text?: string; className: string; children: React.ReactNode }) {
  const { open } = useTalk();
  return (
    <button type="button" aria-haspopup="dialog" onClick={(e) => open({ to, text, from: e.currentTarget })} className={`cursor-pointer ${className}`}>
      {children}
    </button>
  );
}
