"use client";

import { useCallback, useEffect, useId, useImperativeHandle, useLayoutEffect, useRef, useState } from "react";
import { EXAMPLES, FOUND_SHOWN, type FoundTalks, type LastTalk, type Talk, type TalkLine, type TalkPage, askTalk, deletedWords, foundWords, searches, titleOf, titleProblem, withoutBold, wordParts } from "@/lib/talk";
import { counted } from "@/lib/text";
import { Badge } from "./badge";
import { Row, Rows } from "./block";
import { ButtonIcon, button, pill } from "./button";
import { Saved } from "./disclosure";
import { type Done, DoneLine, OFFLINE } from "./done-line";
import { type Edit, EditDialog } from "./edit-dialog";
import { Field, inputClass } from "./fields";
import { Icon, Spinner } from "./icons";
import { SearchField } from "./live-form";
import { Messages, whenSaid } from "./messages";
import { Notice } from "./notice";
import type { Place, Sending } from "./shell";
import { WorkButton } from "./submit-button";

type Props = {
  /** `at`: the moment of the message to read, in the place of the newest answer. */
  ref: React.Ref<{ aim: (to: "write" | "read", at?: string | null) => void }>;
  /** Docked when the page was made by the server. */
  first: boolean;
  /** `sheet`: a phone's, over the page, which waits behind it. `docked`: beside the page, on a computer. */
  mode: "sheet" | "docked" | "away";
  /** The server's first reading is here. */
  ready: boolean;
  place: Place;
  /** What was said in it; null while it is read, and in a new one. */
  talk: Talk | null;
  failed: boolean;
  /** When the message was sent whose answer was still under way in `talk`. */
  asked: number | null;
  timezone: string;
  /** The message on its way in this conversation. */
  sending: Sending | null;
  last: LastTalk | null;
  /** The conversations with an answer that was not seen. */
  unseen: { conversation: string }[];
  /** The list of the conversations is in the place of the open one. */
  list: boolean;
  setList: (list: boolean) => void;
  /** Opens another conversation, at the message of a moment when one is given, or a new one. */
  turnTo: (id: string | null, at?: string | null) => void;
  /** The title as it is shown once it was changed, or why it was not. */
  rename: (id: string, title: string) => Promise<{ title: string } | { error: string }>;
  remove: (id: string) => Promise<{ error: string } | null>;
  retry: () => void;
  error: string | null;
  draft: string;
  example: string;
  type: (text: string) => void;
  fill: (text: string) => void;
  send: () => void;
  close: () => void;
  leave: () => void;
};

/** Said when the server could read nothing of the conversations, not even which one is open. */
export const UNREAD = "Não consegui carregar a conversa. Tente de novo.";

/**
 * The open conversation: a head, what was said, and the field at the foot; or the list of all of them. One `<dialog>` for both screens: a modal sheet on a
 * phone, a panel at the right on a computer. Its place, size and motion are in `globals.css`, under `[data-talk]`.
 */
export function TalkPanel({ ref, first, mode, ready, place, talk, failed, asked, timezone, sending, last, unseen, list, setList, turnTo, rename, remove, retry, error, draft, example, type, fill, send, close, leave }: Props) {
  const box = useRef<HTMLDialogElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const pressedOut = useRef(false);
  const shown = mode !== "away";
  // Only for the server's HTML: were it to follow the cookie as the page is renewed, a panel just closed would open again.
  const [opened] = useState(first);

  /** What was done to a conversation, by its pencil: said at the foot of the panel until something else is done in it. */
  const [done, setDone] = useState<Done | null>(null);

  // The browser's own state of the dialog follows `mode`. The attribute is written by hand on a computer: `show()` would
  // take the focus.
  useLayoutEffect(() => {
    const dialog = box.current;
    if (!dialog) return;
    const modal = dialog.matches(":modal");
    if (mode === "sheet" && !modal) {
      dialog.open = false;
      dialog.showModal();
    } else if (mode !== "sheet") {
      if (modal) dialog.close();
      dialog.open = mode === "docked";
    }
  }, [mode]);

  // Above the keyboard of a phone: the sheet has the size of what is really in view. Not while the person zooms.
  useLayoutEffect(() => {
    const view = window.visualViewport;
    const dialog = box.current;
    if (mode !== "sheet" || !view || !dialog) return;
    const fit = () => {
      if (view.scale > 1.01) return;
      dialog.style.setProperty("--talk-top", `${view.offsetTop}px`);
      dialog.style.setProperty("--talk-height", `${view.height}px`);
    };
    fit();
    view.addEventListener("resize", fit);
    view.addEventListener("scroll", fit);
    return () => {
      view.removeEventListener("resize", fit);
      view.removeEventListener("scroll", fit);
    };
  }, [mode]);

  // What was sent shows at once, until the server's own copy of it is here.
  const arrived = sending !== null && talk?.messages.findLast((m) => m.role === "user" && m.content === sending.text);
  const sent = sending && (!arrived || arrived.id === sending.after) ? sending : null;
  const pending = sending !== null || Boolean(talk?.waiting);
  const latest = talk?.messages.at(-1);
  /** When the message was sent whose answer is not here: a page read meanwhile may bring it before the answer to the send does. */
  const underWay = sending ? (sent || latest?.role === "user" ? sending.at : null) : talk?.waiting ? asked : null;

  /** The message that a search found, by its moment, until the conversation is here to be put at it. */
  const spot = useRef<string | null>(null);
  const land = () => {
    const [list, at] = [scroller.current, spot.current];
    if (!list || !at || !talk) return false;
    spot.current = null;
    const found = [...list.querySelectorAll<HTMLElement>("[data-at]")].find((m) => m.dataset.at === at);
    if (!found) return false;
    list.scrollTop = found.offsetTop - 12;
    placed.current = list.scrollTop;
    if (list.contains(document.activeElement) || document.activeElement === document.body) found.focus({ preventScroll: true });
    return true;
  };

  /** Where the list was last put by code: once the person scrolls away from there, an answer does not move it. */
  const placed = useRef(0);
  /** The last thing the person said at the top, and its answer under it. */
  const settle = () => {
    const list = scroller.current;
    if (!list || land()) return;
    const last = [...list.querySelectorAll<HTMLElement>("[data-sent]")].at(-1);
    if (last) {
      const over = last.previousElementSibling;
      const time = over instanceof HTMLElement && !over.matches("[data-sent], [data-answer]") ? over : last;
      // One longer than half of what is in view leaves the other half to its answer.
      const top = Math.max(time.offsetTop - 12, last.offsetTop + last.offsetHeight - list.clientHeight / 2);
      // The room of the answer is there before it: when it comes, nothing moves.
      if (pending) list.style.setProperty("--answer-from", `${top}px`);
      list.scrollTop = top;
    } else list.scrollTop = list.scrollHeight;
    placed.current = list.scrollTop;
  };

  const unanswered = !pending && latest?.role === "user";

  // Another conversation starts at its own end.
  useLayoutEffect(() => {
    placed.current = 0;
    scroller.current?.style.removeProperty("--answer-from");
  }, [place.key, list]);
  const step = `${place.key} ${sending ? "sending" : ""} ${latest?.id ?? ""}`;
  useLayoutEffect(() => {
    if (!shown || list) return;
    const box = scroller.current;
    if (!box || (placed.current > 0 && Math.abs(box.scrollTop - placed.current) > 48 && !sending)) return;
    settle();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a new message moves the list, not a card that changed
  }, [step, list]);
  useLayoutEffect(() => {
    if (shown) settle();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- when it comes into view, and not with every message
  }, [shown]);

  // While the keyboard comes and goes, the newest stays in view.
  useEffect(() => {
    const list = scroller.current;
    if (!shown || !list) return;
    let height = list.clientHeight;
    const watch = new ResizeObserver(() => {
      const atEnd = list.scrollTop + height >= list.scrollHeight - 48;
      if (list.clientHeight < height && atEnd) {
        list.scrollTop = list.scrollHeight;
        placed.current = list.scrollTop; // where it really went: nowhere, when all of it fits
      }
      height = list.clientHeight;
    });
    watch.observe(list);
    return () => watch.disconnect();
  }, [shown]);

  // A new answer is said once to a screen reader, and nothing else of the list is. The first one read is not new.
  const answer = talk?.messages.findLast((m) => m.role === "assistant");
  const read = ready && (place.id === null || talk !== null);
  const [heard, setHeard] = useState<{ key: number; id: string | undefined; say: string } | null>(null);
  if (read && (heard?.key !== place.key || heard.id !== answer?.id)) setHeard({ key: place.key, id: answer?.id, say: heard?.key === place.key && shown && !list ? withoutBold(answer?.content ?? "") : "" });

  // The field is as tall as what is in it, and scrolls only from its highest size on: with the screen scaled, its height is
  // a fraction of a pixel off, which would be enough for a scroll bar.
  const fit = useCallback(() => {
    const box = field.current;
    if (!box) return;
    box.style.overflowY = "hidden";
    box.style.height = "auto";
    box.style.height = `${box.scrollHeight + box.offsetHeight - box.clientHeight}px`;
    if (box.scrollHeight > box.clientHeight + 1) box.style.overflowY = "auto";
  }, []);
  useLayoutEffect(fit, [fit, draft, shown, list]);
  useEffect(() => {
    if (!field.current) return;
    let width = field.current.clientWidth;
    const watch = new ResizeObserver(([{ target }]) => {
      if (target.clientWidth === width) return;
      fit();
      width = target.clientWidth;
    });
    watch.observe(field.current);
    return () => watch.disconnect();
  }, [fit, list]);

  useImperativeHandle(ref, () => ({
    aim(to, at = null) {
      setDone(null);
      spot.current = at;
      const answers = scroller.current?.querySelectorAll<HTMLElement>("[data-answer]");
      if (at && !talk) scroller.current?.focus({ preventScroll: true });
      else if (at && land()) return;
      else if (to === "read") (answers?.[answers.length - 1] ?? scroller.current)?.focus({ preventScroll: true });
      else {
        const box = field.current;
        box?.focus();
        if (!box?.value || box.value !== box.dataset.example) return;
        // Of a sentence with a gap ("Pedi a … que …"), the gap; of any other example, all of it.
        const gap = box.value.indexOf("…");
        if (gap < 0) box.select();
        else box.setSelectionRange(gap, gap + 1);
      }
    },
  }));

  // Once the open one was deleted, the keyboard goes to the field of the new one.
  const dropped = useRef(false);
  useEffect(() => {
    if (dropped.current && place.id === null) field.current?.focus({ preventScroll: true });
    dropped.current = false;
  }, [place]);
  const turnList = () => {
    setDone(null);
    setList(!list);
  };
  const drop = async (id: string) => {
    dropped.current = id === place.id;
    const failed = await remove(id);
    if (failed) dropped.current = false;
    return failed;
  };

  const way = { leave, replace: mode === "sheet" };
  const fresh = ready && place.id === null && !sending;
  /** When the last message was, and how many there are. */
  const [lately, many] = [sent ? sent.at : latest?.at, (talk?.count ?? 0) + (sent ? 1 : 0)];
  const title = talk?.title ?? (sending ? titleOf(sending.text) : place.id ? "Conversa" : "Nova conversa");
  const elsewhere = unseen.some((u) => u.conversation !== place.id);
  // With large text on a narrow phone the three of them leave room for the title.
  const round = "relative grid size-[max(44px,min(2.75rem,13vw))] shrink-0 cursor-pointer place-items-center rounded-full";

  return (
    <dialog
      ref={box}
      open={opened}
      data-talk
      aria-label={list ? "Conversas" : title}
      // A dialog inside it has a "cancel" and a "close" of its own.
      onCancel={(e) => {
        if (e.target !== e.currentTarget) return;
        e.preventDefault();
        close();
      }}
      // The browser may close it by itself (a second Escape).
      onClose={(e) => mode === "sheet" && e.target === e.currentTarget && close()}
      onKeyDown={(e) => mode === "docked" && e.key === "Escape" && close()}
      onPointerDown={(e) => (pressedOut.current = e.target === e.currentTarget)}
      onClick={(e) => mode === "sheet" && pressedOut.current && e.target === e.currentTarget && close()}
      className="flex-col overflow-hidden border-line bg-white text-body font-medium text-ink open:flex"
    >
      <span aria-hidden className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-line lg:hidden" />
      <div className="flex shrink-0 items-center gap-1 border-b border-line px-2 py-1.5 lg:py-3">
        <button type="button" aria-label={list ? "Voltar à conversa" : `Todas as conversas${elsewhere ? ", resposta nova" : ""}`} onClick={turnList} className={round}>
          <Icon name={list ? "left" : "list"} />
          {elsewhere && !list ? <Dot className="absolute top-1 right-1" /> : null}
        </button>
        {list ? (
          <h2 className="min-w-0 flex-1">Conversas</h2>
        ) : (
          <div className="relative flex min-h-11 min-w-0 flex-1 flex-col justify-center">
            <h2 className={`text-body leading-tight ${talk ? "" : "line-clamp-3"}`}>
              {talk ? (
                <Saved.Provider value={setDone}>
                  <OpenTitle key={talk.id} talk={talk} rename={rename} remove={drop} />
                </Saved.Provider>
              ) : (
                title
              )}
            </h2>
            {lately ? (
              <p className="text-meta text-muted">
                {whenSaid(lately, timezone)} · {counted(many, "mensagem", "mensagens")}
              </p>
            ) : null}
          </div>
        )}
        {list ? null : (
          <button type="button" aria-label="Nova conversa" title="Nova conversa" onClick={() => turnTo(null)} className={round}>
            <Icon name="plus" />
          </button>
        )}
        <button type="button" aria-label={mode === "sheet" ? "Minimizar a conversa" : "Fechar a conversa"} onClick={close} className={round}>
          <Icon name={mode === "sheet" ? "down" : "close"} />
        </button>
      </div>

      <div
        ref={scroller}
        role={list ? undefined : "log"}
        aria-live="off"
        aria-label={list ? undefined : "Mensagens"}
        tabIndex={-1}
        className="relative flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-4 py-3 -outline-offset-2"
      >
        <div aria-hidden className="pointer-events-none absolute top-(--answer-from,0px) left-0 h-full w-px" />
        {list ? (
          <Saved.Provider value={setDone}>
            <Talks here={place.id} unseen={unseen} version={`${last?.id} ${last?.answer?.id} ${last?.waiting}`} turnTo={turnTo} rename={rename} remove={drop} />
          </Saved.Provider>
        ) : (
          <>
            {talk?.more ? <p className="pb-3 text-meta text-muted">As mensagens mais antigas desta conversa não aparecem aqui.</p> : null}
            {(!ready && !failed) || (ready && place.id && !talk && !failed && !sent) ? <p className="text-muted">Carregando a conversa…</p> : null}
            {failed && (!ready || (place.id && !talk)) ? (
              <div className="flex flex-col items-start gap-3">
                <Notice kind="danger" role="alert">
                  {ready ? "Não consegui abrir a conversa." : UNREAD}
                </Notice>
                <WorkButton pending={false} onClick={retry}>
                  Tentar de novo
                </WorkButton>
              </div>
            ) : null}
            {fresh ? <Fresh typed={draft !== "" && draft !== example} fill={fill} /> : null}
            <Messages messages={talk?.messages ?? []} sent={sent} asked={underWay} timezone={timezone} way={way} />
            {unanswered ? <p className="pt-3 text-meta text-muted">A resposta não chegou. Se precisar, envie de novo.</p> : null}
          </>
        )}
      </div>
      <div role="status" className={done ? `shrink-0 px-3 ${list ? "pb-[max(0.5rem,env(safe-area-inset-bottom))]" : "pb-2"}` : ""}>
        {done ? <DoneLine text={done.text} undoing={false} /> : null}
      </div>
      <p role="status" className="sr-only">
        {pending ? "Pensando" : null}
      </p>
      <p aria-live="polite" className="sr-only">
        {heard?.say}
      </p>

      {list ? null : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setDone(null);
            send();
          }}
          className="flex shrink-0 flex-col gap-2 border-t border-line px-4 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))]"
        >
          {error ? (
            <Notice kind="danger" role="alert">
              {error}
            </Notice>
          ) : null}
          <div className="flex items-end gap-2">
            <textarea
              ref={field}
              rows={1}
              value={draft}
              data-example={example || undefined}
              onChange={(e) => type(e.target.value)}
              placeholder="Registre, pergunte ou peça…"
              aria-label="Mensagem para o assistente"
              onKeyDown={(e) => {
                if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
                // On a computer Enter sends, as the line under the field says; on a phone it breaks the line.
                if (e.shiftKey || (mode === "sheet" && !e.metaKey && !e.ctrlKey)) return;
                e.preventDefault();
                setDone(null);
                send();
              }}
              className="max-h-34 min-h-12 min-w-0 flex-1 resize-none rounded-block border border-control bg-white px-4 py-3 placeholder:whitespace-nowrap"
            />
            <button
              type="submit"
              aria-label="Enviar"
              aria-disabled={pending}
              aria-busy={pending}
              // The field keeps the focus, and a phone its keyboard, while the button is pressed.
              onMouseDown={(e) => e.preventDefault()}
              onClick={(e) => pending && e.preventDefault()}
              className="grid size-12 shrink-0 cursor-pointer place-items-center rounded-full bg-ink text-accent aria-disabled:opacity-60"
            >
              {pending ? <Spinner /> : <Icon name="up" stroke={2.6} />}
            </button>
          </div>
          <p className="hidden text-meta text-muted lg:pointer-fine:block">Enter envia. Shift + Enter quebra a linha.</p>
        </form>
      )}
    </dialog>
  );
}

/** An answer that was not seen. */
const Dot = ({ className = "" }: { className?: string }) => <span aria-hidden className={`size-3 rounded-full bg-accent ring-2 ring-white ${className}`} />;

/** A conversation that has not begun: how to begin, near the field. */
function Fresh({ typed, fill }: { typed: boolean; fill: (text: string) => void }) {
  return (
    <div className="mt-auto flex flex-col gap-3">
      <p className="font-display text-title">O que você quer guardar ou saber?</p>
      <p className="text-meta text-muted">Cada assunto fica na sua conversa. As anteriores estão na lista, no canto de cima.</p>
      {typed ? null : (
        <ul aria-label="Exemplos" className="flex flex-wrap gap-2">
          {EXAMPLES.map((text) => (
            <li key={text}>
              <button type="button" onClick={() => fill(text)} className={`${pill(false)} shrink! cursor-pointer py-2 text-left`}>
                {text}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** The one field of the dialog of a conversation. */
function TitleField({ title }: { title: string }) {
  const hint = useId();
  return (
    <div className="flex flex-col gap-1">
      <Field label="Título">
        <input name="title" defaultValue={title} autoComplete="off" aria-describedby={hint} onInput={(e) => e.currentTarget.setCustomValidity(titleProblem(e.currentTarget.value) ?? "")} className={inputClass} />
      </Field>
      <p id={hint} className="text-meta text-muted">
        Até 48 letras. Vazio, volta a ser o começo da conversa.
      </p>
    </div>
  );
}

/** The dialog of one conversation. `changed`: told the new title, or null once it was deleted, for the list. */
const editOf = (c: { id: string; title: string; count: number }, rename: Props["rename"], remove: Props["remove"], changed?: (title: string | null) => void): Edit & { name: string } => ({
  name: `Renomear ou apagar: ${c.title}`,
  title: "Conversa",
  action: async (_, form) => {
    const now = await rename(c.id, String(form.get("title") ?? ""));
    if ("error" in now) return now;
    changed?.(now.title);
    return { done: { text: "Título salvo." } };
  },
  fields: <TitleField title={c.title} />,
  remove: {
    id: c.id,
    label: "Excluir conversa",
    also: deletedWords(c.count),
    said: "Conversa excluída.",
    action: async () => {
      const failed = await remove(c.id);
      if (!failed) changed?.(null);
      return failed;
    },
  },
});

/** The title of the open conversation, which opens its dialog. */
const OpenTitle = ({ talk, rename, remove }: { talk: Talk } & Pick<Props, "rename" | "remove">) => (
  <EditDialog look="line" {...editOf(talk, rename, remove)}>
    <span className="line-clamp-3">{talk.title}</span>
  </EditDialog>
);

type LineProps = {
  t: TalkLine;
  /** The moment of the message that a search found in it. */
  at?: string | null;
  meta?: string;
  here: string | null;
  changed: (id: string, title: string | null) => void;
  children?: React.ReactNode;
} & Pick<Props, "unseen" | "turnTo" | "rename" | "remove">;

/** One conversation, in the list or among what was found. */
const Line = ({ t, at, meta, here, unseen, turnTo, rename, remove, changed, children }: LineProps) => (
  <Row
    roomy
    onPress={() => turnTo(t.id, at)}
    title={t.title}
    meta={meta}
    trail={
      <span className="flex items-center gap-2">
        {unseen.some((u) => u.conversation === t.id) ? (
          <>
            <Dot />
            <span className="sr-only">Resposta nova</span>
          </>
        ) : null}
        {t.id === here ? <Badge look="accent">Aberta</Badge> : <Icon name="right" size={18} className="text-muted" />}
      </span>
    }
    edit={editOf(t, rename, remove, (title) => changed(t.id, title))}
  >
    {children}
  </Row>
);

/** After the last letter, before the search is asked. */
const PAUSE = 250;

/**
 * Every conversation, newest first, by day, some at a time. Read when it is opened; and the first ones again when what
 * is known of the last one changes (`version`). With words in its search, what was found is in its place, and the list
 * waits as it was.
 */
function Talks({ here, unseen, version, turnTo, rename, remove }: { version: string } & Pick<LineProps, "here" | "unseen" | "turnTo" | "rename" | "remove">) {
  const [all, setAll] = useState<TalkPage>({ talks: [], next: null });
  const [state, setState] = useState<"reading" | "failed" | "idle">("reading");
  const [found, setFound] = useState<(FoundTalks & { words: string }) | null>(null);
  const [lost, setLost] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  const read = useCallback(async (before: string) => {
    setState("reading");
    try {
      const got = await askTalk<TalkPage>(`/api/conversa?antes=${encodeURIComponent(before)}`);
      if (!got) return;
      if (!got.ok) return setState("failed");
      const { talks, next } = got.body;
      const isNew = (t: TalkLine) => !talks.some((n) => n.id === t.id);
      setAll((had) => (before ? { talks: [...had.talks.filter(isNew), ...talks], next } : { talks: [...talks, ...had.talks.filter(isNew)], next: had.talks.length > talks.length ? had.next : next }));
      setState("idle");
    } catch {
      setState("failed");
    }
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the list is read from the server
    read("");
  }, [version, read]);

  /** What is searched for now, and the number of the question: an answer to an older one is not listened to. */
  const asked = useRef({ words: "", n: 0 });
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const search = async () => {
    const { words, n } = asked.current;
    if (!searches(words)) return;
    const got = await askTalk<FoundTalks>("/api/conversa/busca", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ words }) }).catch(() => null);
    if (asked.current.n !== n) return;
    setLost(!got?.ok);
    if (got?.ok) setFound({ ...got.body, words });
  };
  const typed = (words: string) => {
    asked.current = { words, n: asked.current.n + 1 };
    clearTimeout(timer.current);
    if (searches(words)) timer.current = setTimeout(search, PAUSE);
    else {
      setFound(null);
      setLost(false);
    }
  };

  /** The place of a line that was deleted: the keyboard goes to the one that takes it. */
  const gone = useRef<number | null>(null);
  useEffect(() => {
    if (gone.current === null) return;
    const lines = box.current?.querySelectorAll<HTMLElement>("li");
    const next = lines?.[Math.min(gone.current, lines.length - 1)]?.querySelector("button") ?? box.current?.querySelector<HTMLElement>("input");
    if (!box.current?.contains(document.activeElement)) next?.focus({ preventScroll: true });
    gone.current = null;
  }, [all, found]);
  const changed = (id: string, title: string | null) => {
    const after = <T extends TalkLine>(talks: T[]) => (title === null ? talks.filter((t) => t.id !== id) : talks.map((t) => (t.id === id ? { ...t, title } : t)));
    if (title === null) gone.current = Math.max((found ?? all).talks.findIndex((t) => t.id === id), 0);
    setAll((had) => ({ ...had, talks: after(had.talks) }));
    setFound((had) => had && { ...had, talks: after(had.talks) });
    // What has the words may be another now.
    asked.current.n++;
    search();
  };

  const line = { here, unseen, turnTo, rename, remove, changed };
  const days = [...new Set(all.talks.map((t) => t.day))];
  return (
    <div ref={box} className="flex flex-col gap-4">
      <SearchField round name="conversa" value="" label="Buscar nas conversas" clear="Limpar a busca" typed={typed} />
      {lost ? (
        <Notice kind="danger" role="alert">
          Não consegui buscar. Tente de novo.
        </Notice>
      ) : null}
      <div role="status" className={found ? "text-meta text-muted" : "-mt-4"}>
        {found ? <p className="wrap-anywhere">{foundWords(found.count, found.words)}</p> : null}
        {found && found.count > FOUND_SHOWN ? <p>As {FOUND_SHOWN} mais recentes. Escreva mais para afinar.</p> : null}
      </div>
      {found ? (
        found.talks.length > 0 ? (
          <Rows label="Conversas encontradas">
            {found.talks.map((t) => (
              <Line key={t.id} t={t} at={t.at} {...line}>
                {t.piece ? (
                  <span className="line-clamp-2 text-meta text-muted">
                    {wordParts(t.piece, found.words).map((p, i) => (p.bold ? <strong key={i} className="font-bold text-ink">{p.text}</strong> : p.text))}
                  </span>
                ) : null}
                <span className="text-meta text-muted">
                  {t.day}, {t.time} · {counted(t.count, "mensagem", "mensagens")}
                </span>
              </Line>
            ))}
          </Rows>
        ) : null
      ) : (
        <>
          <button type="button" onClick={() => turnTo(null)} className={`${button.primary} cursor-pointer`}>
            <ButtonIcon name="plus" />
            Nova conversa
          </button>
          {days.map((day) => (
            <section key={day}>
              <h3 className="first-letter:uppercase">{day}</h3>
              <Rows>
                {all.talks
                  .filter((t) => t.day === day)
                  .map((t) => (
                    <Line key={t.id} t={t} meta={`${t.time} · ${counted(t.count, "mensagem", "mensagens")}`} {...line} />
                  ))}
              </Rows>
            </section>
          ))}
          <p role="status" className="text-muted empty:hidden">
            {state === "reading" && days.length === 0 ? "Carregando…" : state === "idle" && days.length === 0 ? "Nenhuma conversa ainda." : null}
          </p>
          {state === "failed" ? (
            <Notice kind="danger" role="alert">
              {OFFLINE}
            </Notice>
          ) : null}
          {state === "failed" || all.next ? (
            <div>
              <WorkButton pending={state === "reading"} onClick={() => read(all.talks.length > 0 ? (all.next ?? "") : "")}>
                {state === "failed" ? "Tentar de novo" : "Ver mais antigas"}
              </WorkButton>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
