"use client";

import Link from "next/link";
import { Fragment, useEffect, useRef, useState } from "react";
import { confirmProposal, dismissProposal, restoreItem, undoEntry, undoHouseChip, undoPlan, undoReminder, undoTransaction, undoUsChip } from "@/app/actions";
import { type Card, type Shown, type Undo, boldParts, saysWhen, waitingWords } from "@/lib/talk";
import { formatDate, localParts, relativeDay, todayLocal } from "@/lib/time";
import { FileCount } from "./badge";
import { button, pill } from "./button";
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

/** `leave`: what a link does to the conversation it is in. `replace`: the page takes the place of the sheet's entry. */
type Way = { leave: () => void; replace: boolean };

/** "hoje, 09:40". */
export function whenSaid(at: string | number, timezone: string) {
  const { date, time } = localParts(new Date(at), timezone);
  const near = relativeDay(date, todayLocal(timezone));
  return `${near === "hoje" || near === "ontem" ? near : formatDate(new Date(at), timezone)}, ${time}`;
}

/**
 * What was said, in order, each in its bubble, with the time where there was a pause. Under an answer, a card for each
 * thing the assistant did, with "Desfazer", or that it proposes. `sent`: the person's message that the server has not
 * given back yet; `asked`: when the message was sent whose answer is under way.
 */
export function Messages({ messages, sent, asked, timezone, way }: { messages: Shown[]; sent: { text: string; at: number } | null; asked: number | null; timezone: string; way: Way }) {
  // A card's button goes away with what it did: the keyboard stays on its message.
  const pressed = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (pressed.current && document.activeElement === document.body) pressed.current.focus({ preventScroll: true });
    pressed.current = null;
  }, [messages]);

  const times = [...messages.map((m) => Date.parse(m.at)), ...(sent ? [sent.at] : [])].map((at) => ({ at, day: localParts(new Date(at), timezone).date }));
  const time = (i: number) =>
    saysWhen(times[i], times[i - 1] ?? null) ? <li className="self-center text-center text-meta text-muted first-letter:uppercase">{whenSaid(times[i].at, timezone)}</li> : null;

  return (
    <ol className="flex flex-col gap-3 wrap-anywhere" onSubmit={(e) => (pressed.current = (e.target as HTMLElement).closest("li"))}>
      {messages.map((m, i) => (
        <Fragment key={m.id}>
          {time(i)}
          {m.role === "user" ? (
            <Said at={m.at}>{m.content}</Said>
          ) : (
            <li data-answer data-at={m.at} tabIndex={-1} className="flex flex-col items-start gap-2 outline-offset-4 *:max-w-[88%]">
              <div className={answered}>
                {m.content.split(/\n\s*\n/).map((paragraph, n) => (
                  <p key={n} className="whitespace-pre-wrap">
                    {boldParts(paragraph).map((part, k) => (part.bold ? <strong key={k} className="font-bold">{part.text}</strong> : part.text))}
                  </p>
                ))}
              </div>
              {m.page ? (
                <Link href={m.page.href} replace={way.replace} onClick={way.leave} className={`${pill(false)} shrink! py-2`}>
                  {m.page.text}
                </Link>
              ) : null}
              {m.cards.map((c, at) => (
                <CardOf key={`${at}-${c.is}`} c={c} way={way} />
              ))}
              {m.sources.length > 0 ? (
                <div className="flex flex-col text-meta">
                  <span className="text-muted">Fontes</span>
                  {m.sources.map((s) => (
                    <Link key={s.id} href={`/registros?id=${s.id}`} replace={way.replace} onClick={way.leave} className={`self-start ${button.text}`}>
                      {s.text}
                      <FileCount n={s.files} />
                    </Link>
                  ))}
                </div>
              ) : null}
            </li>
          )}
        </Fragment>
      ))}
      {sent ? (
        <>
          {time(messages.length)}
          <Said>{sent.text}</Said>
        </>
      ) : null}
      {asked !== null ? <UnderWay since={asked} /> : null}
    </ol>
  );
}

/** What the person said. `at`: when, by which a search finds it (`data-at`, as in an answer). */
const Said = ({ at, children }: { at?: string; children: React.ReactNode }) => (
  <li data-sent data-at={at} tabIndex={-1} className="max-w-[82%] self-end rounded-bubble rounded-br-tail bg-ink px-4 py-2.5 whitespace-pre-wrap text-white outline-offset-4">
    {children}
  </li>
);

/** The bubble of an answer. */
const answered = "flex flex-col gap-3 rounded-bubble rounded-bl-tail bg-surface px-3.5 py-3";

/** Where an answer will be: three dots, and words that change with the time since the message was sent. The panel tells a screen reader, once. */
function UnderWay({ since }: { since: number }) {
  const [words, setWords] = useState("");
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const say = () => {
      const ms = Date.now() - since;
      const { text, next } = waitingWords(ms);
      setWords(text);
      if (next !== null) timer = setTimeout(say, next - ms);
    };
    say();
    return () => clearTimeout(timer);
  }, [since]);
  return (
    <li aria-hidden data-under-way className="flex">
      <div className={`${answered} max-w-[88%] flex-row! flex-wrap items-center gap-y-0!`}>
        <span className="flex h-(--text-body--line-height) shrink-0 items-center gap-1 self-start">
          {[0, 1, 2].map((n) => (
            <span key={n} className="size-2 animate-dot rounded-full bg-muted" style={{ animationDelay: `${n * 200}ms` }} />
          ))}
        </span>
        {words ? <span className="min-w-min flex-1 wrap-normal text-muted">{words}</span> : null}
      </div>
    </li>
  );
}

function CardOf({ c, way }: { c: Card; way: Way }) {
  if (c.is === "gone") return <p className="w-full rounded-card border border-line bg-white px-4 py-2.5 text-meta text-muted">{c.text}</p>;
  if (c.is === "ask") {
    return (
      <div className="flex w-full flex-col gap-3 rounded-card border-2 border-ink bg-white p-4">
        <p>
          Criar lembrete? <strong className="font-bold">{c.title}</strong> · {c.when}
        </p>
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
      {c.files ? (
        <span className="ml-2 inline-block">
          <FileCount n={c.files} />
        </span>
      ) : null}
    </Link>
  ) : (
    <span className="min-w-0 flex-1 basis-40 py-1.5">{c.text}</span>
  );
  return (
    <div className="w-full rounded-card border border-line bg-white py-1 pr-3 pl-4 text-meta">
      {c.undo ? (
        <NoticeForm action={UNDO[c.undo]} className="flex flex-wrap items-center justify-between gap-x-3" submit={<SubmitButton kind="text">Desfazer</SubmitButton>}>
          {Object.entries(c.fields).map(([name, value]) => (
            <input key={name} type="hidden" name={name} value={value} />
          ))}
          {words}
        </NoticeForm>
      ) : (
        <div className="flex min-h-11 items-center">{words}</div>
      )}
    </div>
  );
}
