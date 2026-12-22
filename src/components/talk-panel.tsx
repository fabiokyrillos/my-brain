"use client";

import { useEffect, useId, useImperativeHandle, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { type Earlier, type Talk, askTalk } from "@/lib/talk";
import { button } from "./button";
import { Fold } from "./disclosure";
import { OFFLINE } from "./done-line";
import { Icon, Spinner } from "./icons";
import { Bubble, Messages } from "./messages";
import { Notice } from "./notice";
import { WorkButton } from "./submit-button";

type Props = {
  ref: React.Ref<{ aim: (to: "write" | "read") => void }>;
  /** Docked when the page was made by the server. */
  first: boolean;
  /** `sheet`: a phone's, over the page, which waits behind it. `docked`: beside the page, on a computer. */
  mode: "sheet" | "docked" | "away";
  talk: Talk | null;
  sending: { text: string; after: string | null } | null;
  error: string | null;
  draft: string;
  example: string;
  type: (text: string) => void;
  send: () => void;
  close: () => void;
  leave: () => void;
};

/**
 * The conversation: a head, what was said, and the field at the foot. One `<dialog>` for both screens: a modal sheet on a
 * phone, a panel at the right on a computer. Its place, size and motion are in `globals.css`, under `[data-talk]`.
 */
export function TalkPanel({ ref, first, mode, talk, sending, error, draft, example, type, send, close, leave }: Props) {
  const box = useRef<HTMLDialogElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const id = useId();
  const [earlier, setEarlier] = useState(false);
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

  const step = `${sending ? "sending" : ""} ${latest?.id ?? ""}`;
  useLayoutEffect(() => {
    if (!shown || earlier) return;
    const list = scroller.current;
    if (!list || (placed.current > 0 && Math.abs(list.scrollTop - placed.current) > 48 && !sending)) return;
    settle();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a new message moves the list, not a card that changed
  }, [step, earlier]);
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
      if (list.clientHeight < height && atEnd) list.scrollTop = placed.current = list.scrollHeight;
      height = list.clientHeight;
    });
    watch.observe(list);
    return () => watch.disconnect();
  }, [shown]);

  // A new answer is said once to a screen reader, and nothing else of the list is. The first one read is not new.
  const answer = talk?.messages.findLast((m) => m.role === "assistant");
  const [heard, setHeard] = useState<{ talk: string | null; id: string | undefined; say: string } | null>(null);
  if (talk && (heard === null || heard.id !== answer?.id)) setHeard({ talk: talk.id, id: answer?.id, say: heard && shown ? (answer?.content ?? "") : "" });

  useLayoutEffect(() => {
    if (!field.current) return;
    field.current.style.height = "auto";
    field.current.style.height = `${field.current.scrollHeight + 2}px`;
  }, [draft, shown, earlier]);

  useImperativeHandle(ref, () => ({
    aim(to) {
      flushSync(() => setEarlier(false));
      const answers = scroller.current?.querySelectorAll<HTMLElement>("[data-answer]");
      if (to === "read") (answers?.[answers.length - 1] ?? scroller.current)?.focus({ preventScroll: true });
      else {
        field.current?.focus();
        if (field.current?.value && field.current.value === field.current.dataset.example) field.current.select();
      }
    },
  }));

  const way = { leave, replace: mode === "sheet" };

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
      <div className="flex shrink-0 items-center gap-2 border-b border-line py-1.5 pr-2 pl-4 lg:py-3">
        <h2 id={id} className="min-w-0 flex-1">
          {earlier ? "Anteriores" : "Conversa"}
        </h2>
        <button type="button" onClick={() => setEarlier(!earlier)} className={`${button.text} cursor-pointer`}>
          {earlier ? "Voltar à conversa" : "Anteriores"}
        </button>
        <button
          type="button"
          aria-label={mode === "sheet" ? "Minimizar a conversa" : "Fechar a conversa"}
          onClick={close}
          className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full"
        >
          <Icon name={mode === "sheet" ? "down" : "close"} />
        </button>
      </div>

      <div
        ref={scroller}
        role={earlier ? undefined : "log"}
        aria-live="off"
        aria-label={earlier ? undefined : "Mensagens"}
        tabIndex={-1}
        className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3 -outline-offset-2"
      >
        {earlier ? (
          <EarlierTalks way={way} />
        ) : (
          <>
            {talk?.more ? <p className="pb-3 text-meta text-muted">As mensagens mais antigas desta conversa não aparecem aqui.</p> : null}
            {talk === null && !waitingBubble ? <p className="text-muted">Carregando a conversa…</p> : null}
            {talk && talk.messages.length === 0 && !waitingBubble ? (
              <p className="text-muted">Registre, pergunte ou peça do seu jeito: “gastei 10 no café, pix”, “o que tem para hoje?”.</p>
            ) : null}
            <Messages messages={talk?.messages ?? []} way={way}>
              {waitingBubble ? <Bubble>{waitingBubble}</Bubble> : null}
            </Messages>
            {unanswered ? <p className="pt-3 text-meta text-muted">A resposta não chegou. Se precisar, envie de novo.</p> : null}
          </>
        )}
        <p role="status" className={pending && !earlier ? "pt-3 text-label text-muted" : "sr-only"}>
          {pending ? "Pensando…" : null}
        </p>
      </div>
      <p aria-live="polite" className="sr-only">
        {heard?.say}
      </p>

      {earlier ? null : (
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

/** The conversations that are over, newest first, by day, some at a time. Read when asked for, and only to be read. */
function EarlierTalks({ way }: { way: { leave: () => void; replace: boolean } }) {
  const [list, setList] = useState<Earlier>({ conversations: [], next: "" });
  const [state, setState] = useState<"reading" | "failed" | "idle">("reading");

  const read = async (before: string) => {
    setState("reading");
    try {
      const got = await askTalk<Earlier>(`/api/conversa?antes=${encodeURIComponent(before)}`);
      if (!got) return;
      if (!got.ok) return setState("failed");
      setList((had) => ({ conversations: [...had.conversations, ...got.body.conversations], next: got.body.next }));
      setState("idle");
    } catch {
      setState("failed");
    }
  };
  const begun = useRef(false);
  useEffect(() => {
    if (begun.current) return;
    begun.current = true;
    read("");
  }, []);

  const days = [...new Set(list.conversations.map((c) => c.day))];
  return (
    <div className="flex flex-col gap-4">
      {days.map((day) => (
        <section key={day}>
          <h3 className="first-letter:uppercase">{day}</h3>
          {list.conversations
            .filter((c) => c.day === day)
            .map((c) => (
              <Fold key={c.id} list label={`${c.time} · ${c.messages[0].content.replace(/\s+/g, " ").slice(0, 60)}`}>
                {c.more ? <p className="pb-3 text-meta text-muted">As mensagens mais antigas desta conversa não aparecem aqui.</p> : null}
                <Messages old messages={c.messages} way={way} />
              </Fold>
            ))}
        </section>
      ))}
      <p role="status" className="text-muted empty:hidden">
        {state === "reading" ? "Carregando…" : state === "idle" && days.length === 0 ? "Nenhuma conversa anterior." : null}
      </p>
      {state === "failed" ? (
        <Notice kind="danger" role="alert">
          {OFFLINE}
        </Notice>
      ) : null}
      {state === "failed" || (list.next && list.conversations.length > 0) ? (
        <div>
          <WorkButton pending={state === "reading"} onClick={() => read(list.next ?? "")}>
            {state === "failed" ? "Tentar de novo" : "Ver mais"}
          </WorkButton>
        </div>
      ) : null}
    </div>
  );
}
