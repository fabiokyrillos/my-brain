"use client";

import { useCallback, useEffect, useId, useImperativeHandle, useLayoutEffect, useRef, useState } from "react";
import { EXAMPLES, type LastTalk, type Talk, type TalkPage, askTalk, titleOf } from "@/lib/talk";
import { counted } from "@/lib/text";
import { Badge } from "./badge";
import { Row, Rows } from "./block";
import { ButtonIcon, button, pill } from "./button";
import { OFFLINE } from "./done-line";
import { Icon, Spinner } from "./icons";
import { Bubble, Messages } from "./messages";
import { Notice } from "./notice";
import type { Place, Sending } from "./shell";
import { WorkButton } from "./submit-button";

type Props = {
  ref: React.Ref<{ aim: (to: "write" | "read") => void }>;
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
  /** The message on its way in this conversation. */
  sending: Sending | null;
  last: LastTalk | null;
  /** The conversations with an answer that was not seen. */
  unseen: { conversation: string }[];
  /** The list of the conversations is in the place of the open one. */
  list: boolean;
  setList: (list: boolean) => void;
  /** Opens another conversation, or a new one. */
  turnTo: (id: string | null) => void;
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

/**
 * The open conversation: a head, what was said, and the field at the foot; or the list of all of them. One `<dialog>` for both screens: a modal sheet on a
 * phone, a panel at the right on a computer. Its place, size and motion are in `globals.css`, under `[data-talk]`.
 */
export function TalkPanel({ ref, first, mode, ready, place, talk, failed, sending, last, unseen, list, setList, turnTo, retry, error, draft, example, type, fill, send, close, leave }: Props) {
  const box = useRef<HTMLDialogElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const id = useId();
  const pressedOut = useRef(false);
  const shown = mode !== "away";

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

  /** Where the list was last put by code: once the person scrolls away from there, an answer does not move it. */
  const placed = useRef(0);
  /** The last thing the person said at the top, and its answer under it. */
  const settle = () => {
    const list = scroller.current;
    if (!list) return;
    const last = [...list.querySelectorAll<HTMLElement>("[data-sent]")].at(-1);
    list.scrollTop = last ? last.offsetTop - 12 : list.scrollHeight;
    placed.current = list.scrollTop;
  };

  // What was sent shows at once, until the server's own copy of it is here.
  const arrived = sending !== null && talk?.messages.findLast((m) => m.role === "user" && m.content === sending.text);
  const waitingBubble = sending && (!arrived || arrived.id === sending.after) ? sending.text : null;
  const pending = sending !== null || Boolean(talk?.waiting);
  const latest = talk?.messages.at(-1);
  const unanswered = !pending && latest?.role === "user";

  // Another conversation starts at its own end.
  useLayoutEffect(() => {
    placed.current = 0;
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
  if (read && (heard?.key !== place.key || heard.id !== answer?.id)) setHeard({ key: place.key, id: answer?.id, say: heard?.key === place.key && shown && !list ? (answer?.content ?? "") : "" });

  useLayoutEffect(() => {
    if (!field.current) return;
    field.current.style.height = "auto";
    field.current.style.height = `${field.current.scrollHeight + 2}px`;
  }, [draft, shown, list]);

  useImperativeHandle(ref, () => ({
    aim(to) {
      const answers = scroller.current?.querySelectorAll<HTMLElement>("[data-answer]");
      if (to === "read") (answers?.[answers.length - 1] ?? scroller.current)?.focus({ preventScroll: true });
      else {
        field.current?.focus();
        if (field.current?.value && field.current.value === field.current.dataset.example) field.current.select();
      }
    },
  }));

  const way = { leave, replace: mode === "sheet" };
  const fresh = ready && place.id === null && !sending;
  const title = talk?.title ?? (sending ? titleOf(sending.text) : place.id ? "Conversa" : "Nova conversa");
  const elsewhere = unseen.some((u) => u.conversation !== place.id);
  // With large text on a narrow phone the three of them leave room for the title.
  const round = "relative grid size-[max(44px,min(2.75rem,13vw))] shrink-0 cursor-pointer place-items-center rounded-full";

  return (
    <dialog
      ref={box}
      open={first}
      data-talk
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      // The browser may close it by itself (a second Escape).
      onClose={() => mode === "sheet" && close()}
      onKeyDown={(e) => mode === "docked" && e.key === "Escape" && close()}
      onPointerDown={(e) => (pressedOut.current = e.target === e.currentTarget)}
      onClick={(e) => mode === "sheet" && pressedOut.current && e.target === e.currentTarget && close()}
      className="flex-col overflow-hidden border-line bg-white text-body font-medium text-ink open:flex"
    >
      <span aria-hidden className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-line lg:hidden" />
      <div className="flex shrink-0 items-center gap-1 border-b border-line px-2 py-1.5 lg:py-3">
        <button type="button" aria-label={list ? "Voltar à conversa" : `Todas as conversas${elsewhere ? ", resposta nova" : ""}`} onClick={() => setList(!list)} className={round}>
          <Icon name={list ? "left" : "list"} />
          {elsewhere && !list ? <Dot className="absolute top-1 right-1" /> : null}
        </button>
        <h2 id={id} className="min-w-0 flex-1 truncate">
          {list ? "Conversas" : title}
        </h2>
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
        {list ? (
          <Talks here={place.id} unseen={unseen} version={`${last?.id} ${last?.answer?.id} ${last?.waiting}`} turnTo={turnTo} />
        ) : (
          <>
            {talk?.more ? <p className="pb-3 text-meta text-muted">As mensagens mais antigas desta conversa não aparecem aqui.</p> : null}
            {!ready || (place.id && !talk && !failed && !waitingBubble) ? <p className="text-muted">Carregando a conversa…</p> : null}
            {place.id && !talk && failed ? (
              <div className="flex flex-col items-start gap-3">
                <Notice kind="danger" role="alert">
                  Não consegui abrir a conversa.
                </Notice>
                <WorkButton pending={false} onClick={retry}>
                  Tentar de novo
                </WorkButton>
              </div>
            ) : null}
            {fresh ? <Fresh last={last} typed={draft !== "" && draft !== example} fill={fill} turnTo={turnTo} /> : null}
            <Messages messages={talk?.messages ?? []} way={way}>
              {waitingBubble ? <Bubble>{waitingBubble}</Bubble> : null}
            </Messages>
            {unanswered ? <p className="pt-3 text-meta text-muted">A resposta não chegou. Se precisar, envie de novo.</p> : null}
          </>
        )}
        <p role="status" className={pending && !list ? "pt-3 text-label text-muted" : "sr-only"}>
          {pending ? "Pensando…" : null}
        </p>
      </div>
      <p aria-live="polite" className="sr-only">
        {heard?.say}
      </p>

      {list ? null : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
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
          <p className="text-meta text-muted max-lg:hidden">Enter envia. Shift + Enter quebra a linha.</p>
        </form>
      )}
    </dialog>
  );
}

/** An answer that was not seen. */
const Dot = ({ className = "" }: { className?: string }) => <span aria-hidden className={`size-3 rounded-full bg-accent ring-2 ring-white ${className}`} />;

/** A conversation that has not begun: how to begin, near the field, and the way back to the one before. */
function Fresh({ last, typed, fill, turnTo }: { last: LastTalk | null; typed: boolean; fill: (text: string) => void; turnTo: (id: string) => void }) {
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
      {last ? (
        <div className="border-t border-line">
          <Rows label="Conversa anterior">
            <Row lead={<Icon name="talk" />} title="Continuar a anterior" meta={last.title} roomy onPress={() => turnTo(last.id)} trail={<Icon name="right" size={18} className="text-muted" />} />
          </Rows>
        </div>
      ) : null}
    </div>
  );
}

/**
 * Every conversation, newest first, by day, some at a time. Read when it is opened; and the first ones again when what
 * is known of the last one changes (`version`).
 */
function Talks({ here, unseen, version, turnTo }: { here: string | null; unseen: { conversation: string }[]; version: string; turnTo: (id: string | null) => void }) {
  const [all, setAll] = useState<TalkPage>({ talks: [], next: null });
  const [state, setState] = useState<"reading" | "failed" | "idle">("reading");

  const read = useCallback(async (before: string) => {
    setState("reading");
    try {
      const got = await askTalk<TalkPage>(`/api/conversa?antes=${encodeURIComponent(before)}`);
      if (!got) return;
      if (!got.ok) return setState("failed");
      const { talks, next } = got.body;
      const isNew = (t: TalkPage["talks"][number]) => !talks.some((n) => n.id === t.id);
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

  const days = [...new Set(all.talks.map((t) => t.day))];
  return (
    <div className="flex flex-col gap-4">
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
                <Row
                  key={t.id}
                  roomy
                  onPress={() => turnTo(t.id)}
                  title={<span className="block truncate">{t.title}</span>}
                  meta={`${t.time} · ${counted(t.count, "mensagem", "mensagens")}`}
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
                />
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
    </div>
  );
}
