"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { confirmProposal, dismissProposal, restoreItem, undoEntry, undoHouseChip, undoPlan, undoReminder, undoTransaction, undoUsChip } from "@/app/actions";
import type { Card, Shown, Undo } from "@/lib/talk";
import { button } from "./button";
import { NoticeForm, type NoticeAction } from "./notice-form";
import { SubmitButton } from "./submit-button";

const UNDO: Record<Undo, NoticeAction> = {
  entry: undoEntry,
  reminder: undoReminder,
  transaction: undoTransaction,
  plan: undoPlan,
  house: undoHouseChip,
  us: undoUsChip,
  removed: restoreItem,
};

const flat = "rounded-card border border-line bg-white px-4 py-2.5 text-meta";

/** `leave`: what a link does to the conversation it is in. `replace`: the page takes the place of the sheet's entry. */
type Way = { leave: () => void; replace: boolean };

/**
 * What was said, in order. Under an answer, a card for each thing the assistant did, with "Desfazer", or that it
 * proposes. `old`: a conversation that is over, only to be read.
 */
export function Messages({ messages, old = false, way, children }: { messages: Shown[]; old?: boolean; way: Way; children?: React.ReactNode }) {
  // A card's button goes away with what it did: the keyboard stays on its message.
  const pressed = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (pressed.current && document.activeElement === document.body) pressed.current.focus({ preventScroll: true });
    pressed.current = null;
  }, [messages]);

  return (
    <ol className="flex flex-col gap-3 wrap-anywhere" onSubmit={(e) => (pressed.current = (e.target as HTMLElement).closest("li"))}>
      {messages.map((m) =>
        m.role === "user" ? (
          <Bubble key={m.id}>{m.content}</Bubble>
        ) : (
          <li key={m.id} data-answer tabIndex={-1} className="mr-8 flex flex-col gap-2 outline-offset-4">
            <p className="whitespace-pre-wrap">{m.content}</p>
            {m.cards.map((c, at) => (
              <CardOf key={`${at}-${c.is}`} c={c} old={old} way={way} />
            ))}
            {m.sources.length > 0 ? (
              <div className="flex flex-col text-meta">
                <span className="text-muted">Fontes</span>
                {m.sources.map((s) => (
                  <Link key={s.id} href={`/registros?id=${s.id}`} replace={way.replace} onClick={way.leave} className={`self-start ${button.text}`}>
                    {s.text}
                  </Link>
                ))}
              </div>
            ) : null}
          </li>
        ),
      )}
      {children}
    </ol>
  );
}

/** What the person said. */
export const Bubble = ({ children }: { children: React.ReactNode }) => (
  <li data-sent className="ml-8 self-end rounded-card bg-ink px-4 py-2.5 whitespace-pre-wrap text-white">
    {children}
  </li>
);

function CardOf({ c, old, way }: { c: Card; old: boolean; way: Way }) {
  if (c.is === "gone") return <p className={`${flat} text-muted`}>{c.text}</p>;
  if (c.is === "ask") {
    const words = (
      <p>
        Criar lembrete? <strong className="font-bold">{c.title}</strong> · {c.when}
      </p>
    );
    if (old) return <div className={flat}>{words}</div>;
    return (
      <div className="flex flex-col gap-3 rounded-card border-2 border-ink bg-white p-4">
        {words}
        <div className="flex flex-wrap gap-2">
          <NoticeForm action={confirmProposal} submit={<SubmitButton>Confirmar</SubmitButton>}>
            <input type="hidden" name="id" value={c.id} />
          </NoticeForm>
          <NoticeForm action={dismissProposal} submit={<SubmitButton>Agora não</SubmitButton>}>
            <input type="hidden" name="id" value={c.id} />
          </NoticeForm>
        </div>
      </div>
    );
  }
  const words = c.href ? (
    <Link href={c.href} replace={way.replace} onClick={way.leave} className="min-w-0 flex-1 basis-40 py-1.5 underline decoration-line underline-offset-4">
      {c.text}
    </Link>
  ) : (
    <span className="min-w-0 flex-1 basis-40 py-1.5">{c.text}</span>
  );
  if (old) return <div className={`flex ${flat}`}>{words}</div>;
  return (
    <div className="rounded-card border border-line bg-white py-1 pr-3 pl-4 text-meta">
      <NoticeForm action={UNDO[c.undo]} className="flex flex-wrap items-center justify-between gap-x-3" submit={<SubmitButton kind="text">Desfazer</SubmitButton>}>
        {Object.entries(c.fields).map(([name, value]) => (
          <input key={name} type="hidden" name={name} value={value} />
        ))}
        {words}
      </NoticeForm>
    </div>
  );
}
