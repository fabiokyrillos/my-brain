"use client";

import Link from "next/link";
import { Fragment, useEffect, useRef, useState, useTransition } from "react";
import { confirmProposal, dismissProposal, restoreItem, undoEntry, undoHouseChip, undoPlan, undoProposal, undoReminder, undoTransaction, undoUsChip } from "@/app/actions";
import { type Opened, openTransaction } from "@/app/financas/actions";
import { editTransaction } from "@/app/financas/edit-transaction";
import { type Card, type Shown, type Undo, boldParts, headsOf, piecesOf, saidAbout, waitingWords, wholeAmounts } from "@/lib/talk";
import { formatDate, localParts, relativeDay, todayLocal } from "@/lib/time";
import { amountSize } from "./amount-row";
import { FileCount } from "./badge";
import { button, pill } from "./button";
import { sending } from "./delete-form";
import { Beyond } from "./dialog";
import { OFFLINE, type Said as Done } from "./done-line";
import { Dots } from "./dots";
import { EditSheet, withUndo } from "./edit-dialog";
import { Icon } from "./icons";
import { NoticeForm, type NoticeAction } from "./notice-form";
import { SubmitButton, WorkButton } from "./submit-button";

const UNDO: Record<Undo, NoticeAction> = {
  entry: undoEntry,
  reminder: undoReminder,
  transaction: undoTransaction,
  plan: undoPlan,
  house: undoHouseChip,
  us: undoUsChip,
  removed: restoreItem,
  suggestion: undoProposal,
};

/** `leave`: what a link does to the conversation it is in. `replace`: the page takes the place of the sheet's entry. */
type Way = { leave: () => void; replace: boolean };

/** Opens a transaction over the conversation, from the control that was pressed. */
type Open = (id: string, from: HTMLElement) => Promise<void>;

/** "hoje, 09:40". */
function whenSaid(at: string | number, timezone: string) {
  const { date, time } = localParts(new Date(at), timezone);
  const near = relativeDay(date, todayLocal(timezone));
  return `${near === "hoje" || near === "ontem" ? near : formatDate(new Date(at), timezone)}, ${time}`;
}

/**
 * What was said, in order, each in its bubble, with the time where there was a pause and what it is about where that changed. Under an answer, a card for each
 * thing the assistant did, with "Desfazer", or that it proposes. `sent`: the person's message that the server has not
 * given back yet; `asked`: when the message was sent whose answer is under way; `say`: tells what was done, at the foot of the panel.
 */
export function Messages({ messages, sent, asked, timezone, way, say }: { messages: Shown[]; sent: { text: string; at: number; about: string | null } | null; asked: number | null; timezone: string; way: Way; say: (done: Done) => void }) {
  // A card's button goes away with what it did: the keyboard stays on its message.
  const pressed = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (pressed.current && document.activeElement === document.body) pressed.current.focus({ preventScroll: true });
    pressed.current = null;
  }, [messages]);

  const all = [...messages.map((m) => ({ role: m.role, about: m.about, at: Date.parse(m.at) })), ...(sent ? [{ role: "user" as const, about: sent.about, at: sent.at }] : [])];
  const heads = headsOf(all.map((m) => ({ ...m, day: localParts(new Date(m.at), timezone).date })));
  const head = (i: number) =>
    heads[i].time ? (
      <li className="self-center text-center text-meta text-balance text-muted first-letter:uppercase">
        {whenSaid(all[i].at, timezone)}
        {heads[i].about ? ` · sobre ${saidAbout(heads[i].about)}` : null}
      </li>
    ) : null;

  /** The transaction that is being edited, over the conversation. */
  const [editing, setEditing] = useState<Opened | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const edit: Open = async (id, from) => {
    say(null);
    const read = await openTransaction(id).catch(() => null);
    if (read === null) return say({ error: OFFLINE });
    if (read === "gone") return say({ error: "Esse lançamento não existe mais." });
    // Pressed, and left before it came.
    if (!from.isConnected || !from.checkVisibility()) return;
    opener.current = from;
    setEditing(read);
  };

  return (
    <>
    <ol className="flex flex-col gap-3 wrap-anywhere" onSubmit={(e) => {
        pressed.current = (e.target as HTMLElement).closest("li");
        say(null);
      }}>
      {messages.map((m, i) => (
        <Fragment key={m.id}>
          {head(i)}
          {m.role === "user" ? (
            <Said at={m.at}>{m.content}</Said>
          ) : (
            <li data-answer data-at={m.at} tabIndex={-1} className="flex flex-col items-start gap-2 outline-offset-4 *:max-w-[max(88%,min(100%,16rem))]">
              <div className={answered}>
                {piecesOf(wholeAmounts(m.content)).map((piece, n) =>
                  piece.items ? (
                    <ul key={n} className="flex flex-col gap-1.5">
                      {piece.items.map((item, k) => (
                        <li key={k} className="flex gap-2">
                          <span className="shrink-0">{item.mark ?? "•"}</span>
                          <span className="min-w-0 whitespace-pre-wrap">{inBold(item.text)}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p key={n} className="whitespace-pre-wrap">
                      {inBold(piece.text)}
                    </p>
                  ),
                )}
              </div>
              {m.page ? (
                <Link href={m.page.href} replace={way.replace} onClick={way.leave} className={`${pill(false)} shrink! py-2`}>
                  {m.page.text}
                </Link>
              ) : null}
              {m.cards.map((c, at) => (
                <CardOf key={`${at}-${c.is}`} c={c} way={way} edit={edit} say={say} />
              ))}
              {m.sources.length > 0 ? (
                <div className="flex flex-col text-meta">
                  <span className="text-muted">Fontes</span>
                  {m.sources.map((s) => (
                    <Link key={s.id} href={`/registros?id=${s.id}`} replace={way.replace} onClick={way.leave} className={`self-start ${button.tonal}`}>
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
          {head(messages.length)}
          <Said>{sent.text}</Said>
        </>
      ) : null}
      {asked !== null ? <UnderWay since={asked} /> : null}
    </ol>
    {editing ? <Editing {...editing} opener={opener} closed={() => setEditing(null)} say={say} leave={way.leave} /> : null}
    </>
  );
}

/** The dialog of a transaction, the same that its line has in "Lançamentos"; what was saved is said in the conversation, which stays as it was. */
function Editing({ t, categories, extra, warranties, opener, closed, say, leave }: Opened & { opener: React.RefObject<HTMLElement | null>; closed: () => void; say: (done: Done) => void; leave: () => void }) {
  const { title, before, action, fields, about, note, links, remove, copy } = editTransaction(t, categories, extra, warranties);
  return (
    <Beyond.Provider value={leave}>
      <EditSheet title={title} closed={closed} opener={opener} saved={(done) => say(withUndo({ action, before }, done))} {...{ action, fields, about, note, links, remove, copy }} />
    </Beyond.Provider>
  );
}

const inBold = (text: string) => boldParts(text).map((part, k) => (part.bold ? <strong key={k} className="font-semibold">{part.text}</strong> : part.text));

/** What the person said. `at`: when, by which a search finds it (`data-at`, as in an answer). */
const Said = ({ at, children }: { at?: string; children: React.ReactNode }) => (
  <li data-sent data-at={at} tabIndex={-1} className="max-w-[82%] self-end rounded-card rounded-br-tag bg-night px-4 py-2.5 whitespace-pre-wrap text-on-night outline-offset-4">
    {children}
  </li>
);

/** The bubble of an answer. */
const answered = "flex flex-col gap-3 rounded-card rounded-bl-tag bg-sunken px-[min(0.875rem,4.5vw)] py-3";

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
        <Dots className="h-(--text-body--line-height) self-start text-muted" />
        {words ? <span className="min-w-min flex-1 wrap-normal text-muted">{words}</span> : null}
      </div>
    </li>
  );
}

function CardOf({ c, way, edit, say }: { c: Card; way: Way; edit: Open; say: (done: Done) => void }) {
  if (c.is === "gone") return <p className="w-full px-1 text-meta text-muted">{wholeAmounts(c.text)}</p>;
  if (c.is === "ask") {
    /** The answer, and then what was done, with its way back, at the foot of the panel: the question has gone. */
    const answer =
      (action: typeof confirmProposal, text: string): NoticeAction =>
      async (previous, typed) => {
        const error = await action(null, typed);
        if (!error) say({ text, undo: sending(undoProposal, { id: c.id }) });
        return error;
      };
    return (
      <div data-card className="flex w-full max-w-full! flex-col gap-3 rounded-card edge border-ink bg-card p-4">
        <p>
          Criar lembrete? <strong className="font-semibold">{c.title}</strong> · {c.when}
        </p>
        <div className="flex flex-wrap gap-2">
          <NoticeForm action={answer(confirmProposal, "Lembrete criado")} submit={<SubmitButton kind="primary">Confirmar</SubmitButton>}>
            <input type="hidden" name="id" value={c.id} />
          </NoticeForm>
          <NoticeForm action={answer(dismissProposal, "Sugestão descartada")} submit={<SubmitButton>Agora não</SubmitButton>}>
            <input type="hidden" name="id" value={c.id} />
          </NoticeForm>
        </div>
      </div>
    );
  }
  const name = wholeAmounts(c.text);
  const files = c.files ? (
    <span className="ml-2 inline-block">
      <FileCount n={c.files} />
    </span>
  ) : null;
  const what = (
    <div className="flex items-start gap-2.5">
      <Icon name="check" size={20} stroke={2.6} className="h-(--text-body--line-height) shrink-0" />
      <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-3">
        <div className="min-w-0 flex-1 basis-32">
          {c.href ? (
            <Link href={c.href} replace={way.replace} onClick={way.leave} className="press underline decoration-control underline-offset-4">
              {name}
              {files}
            </Link>
          ) : (
            <p className={c.lines ? "font-semibold" : ""}>{name}</p>
          )}
          {c.lines?.map((line) => (
            <p key={line} className="text-meta text-muted">
              {wholeAmounts(line)}
            </p>
          ))}
        </div>
        {c.amount ? <span className={`font-semibold whitespace-nowrap ${amountSize(c.amount)}`}>{c.amount}</span> : null}
      </div>
    </div>
  );
  const { undo, edit: transaction } = c;
  return (
    <div data-card className="w-full max-w-full! rounded-card raised p-[min(1rem,5vw)]">
      {undo ? (
        <NoticeForm
          action={UNDO[undo]}
          submit={
            <div className="flex flex-wrap gap-2 *:min-w-fit *:grow *:basis-[calc(50%-0.25rem)] *:only:grow-0">
              {transaction ? <EditButton open={(from) => edit(transaction, from)} /> : null}
              <SubmitButton kind="tonal">Desfazer</SubmitButton>
            </div>
          }
        >
          {Object.entries(c.fields).map(([name, value]) => (
            <input key={name} type="hidden" name={name} value={value} />
          ))}
          {what}
        </NoticeForm>
      ) : (
        what
      )}
    </div>
  );
}

/** Reads the transaction when it is pressed, and not with the conversation. */
function EditButton({ open }: { open: (from: HTMLElement) => Promise<void> }) {
  const own = useRef<HTMLButtonElement>(null);
  const [pending, start] = useTransition();
  return (
    <WorkButton ref={own} kind="tonal" pending={pending} onClick={() => start(() => open(own.current!))}>
      Editar
    </WorkButton>
  );
}
