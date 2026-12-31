"use client";

import { useRouter } from "next/navigation";
import { startTransition, useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { undoEntry } from "@/app/actions";
import { BackLink } from "@/components/back-link";
import { button } from "@/components/button";
import { LeaveButton } from "@/components/dialog";
import { sayOn } from "@/components/done-line";
import { Field, inputClass } from "@/components/fields";
import { IconButton } from "@/components/icon-button";
import { useAskToLeave } from "@/components/leave";
import { LeavePage } from "@/components/leave-page";
import { NoticeForm, type NoticeAction } from "@/components/notice-form";
import { useTalk } from "@/components/shell";
import { WorkButton } from "@/components/submit-button";
import { formOf } from "@/components/tick";
import { type Began, textProblem } from "@/lib/entries";
import { type Start, WARN, purchaseWords } from "@/lib/expiries";
import { savedWithout } from "@/lib/files";
import { TopBar } from "@/components/top-bar";
import { WhoseField } from "@/components/whose-field";
import { AboutFields, ExpiryFields } from "./about-fields";
import { createEntry } from "./actions";
import { ChosenFiles, useChosenFiles } from "./add-files";
import { sendParts } from "./file-parts";
import type { AtWork } from "./work-fields";

/**
 * "Guardar": a record written by hand, in the place where one opens. Nothing of it goes to the conversation. The
 * record is saved first; then its files go one by one, and its page opens and says when some of them did not. `list`:
 * the address of the list it was opened from; `now`: the local minute, where "Quando" starts; `start`: it was opened for
 * something that expires, of the house or of a purchase, and the focus starts on its day.
 */
export function NewEntry({ list, now, start, companies }: { list: string; now: string; start: Start | null; companies: AtWork["companies"] }) {
  return (
    <LeavePage keeps={{ path: "/registros", param: "novo" }}>
      <article className="flex min-w-0 flex-col gap-4 [--gap:1rem] narrow:grow">
        <TopBar
          narrow
          titled
          name="Guardar"
          back={
            <BackLink href={list} stay>
              Registros
            </BackLink>
          }
        />
        <div>
          <div className="flex min-h-control items-center justify-between gap-3 phone:min-h-(--top) phone:pl-[calc(var(--top)-0.5rem)]">
            <h1>Guardar</h1>
            <IconButton href={list} scroll={false} name="Fechar o formulário" title="Fechar o formulário" icon="close" className="-mr-2 narrow:hidden" />
          </div>
          {start?.purchase ? <p className="wrap-anywhere text-muted">Da compra: {purchaseWords(start.purchase, now)}</p> : null}
        </div>
        <Form list={list} now={now} start={start} companies={companies} />
      </article>
    </LeavePage>
  );
}

function Form({ list, now, start, companies }: React.ComponentProps<typeof NewEntry>) {
  const router = useRouter();
  const box = useRef<HTMLDivElement>(null);
  const text = useRef<HTMLTextAreaElement>(null);
  /** The record that this form makes: however many times it is sent, it is one. */
  const id = useRef<string | null>(null);
  /** It was saved, and its page is on its way. A second press that was already going finds this. */
  const saved = useRef(false);
  const [done, setDone] = useState(false);
  const choice = useChosenFiles();
  const { files, reading } = choice;
  /** What the button says while the files go. */
  const [sending, setSending] = useState<string | null>(null);
  useAskToLeave(sending !== null, "Os arquivos ainda estão sendo enviados. Sair assim mesmo?");
  const here = useRef(true);
  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
    };
  }, []);

  // The page may be new with the form in it, and then nothing else takes the focus to its field.
  const toExpiry = start !== null;
  /** What nobody was asked has its answer here. */
  const [began] = useState<Began>({ kind: start ? "fact" : "note", area: start && !start.purchase ? "home" : null, at: now, warn: WARN, companies });
  useEffect(() => {
    if (toExpiry) box.current?.querySelector<HTMLElement>("[data-focus]")?.focus();
  }, [toExpiry]);

  const finish = async (mine: string) => {
    let out = 0;
    for (const [i, { name, parts }] of files.entries()) {
      setSending(files.length === 1 ? "Enviando o arquivo…" : `Enviando ${i + 1} de ${files.length}…`);
      if ((await sendParts(mine, name, parts)) !== null) out++;
    }
    setSending(null);
    // Who left meanwhile is not brought back.
    if (!here.current) return;
    const page = `/registros?id=${mine}`;
    const undo = () => undoEntry(null, formOf({ id: mine }));
    sayOn(page, out > 0 ? { error: savedWithout(out) } : { text: "Registro salvo.", ...(files.length === 0 ? { undo, gone: "/registros" } : {}) });
    startTransition(() => router.replace(page));
  };

  const save: NoticeAction = async (_, form) => {
    if (saved.current) return { stays: true };
    const mine = (id.current ??= crypto.randomUUID());
    const problem = await createEntry(mine, form);
    if (problem) return problem;
    saved.current = true;
    setDone(true);
    // Not awaited: while the action of a form runs, no link of the app opens, and who chose to leave would stay.
    void finish(mine);
    return { stays: true };
  };

  return (
    <div
      ref={box}
      // What the fields say is seen by the form itself; the files are not in it.
      data-unsaved={(files.length > 0 || reading) && !done ? "" : undefined}
      className="flex min-w-0 flex-col narrow:grow"
      onSubmitCapture={(e) => {
        // The form says it at the field, before anything is sent.
        text.current?.setCustomValidity(textProblem(text.current.value) ?? "");
        if (reading) e.preventDefault();
      }}
    >
      <NoticeForm strip="pane" action={save} className="flex min-w-0 flex-col gap-3 narrow:grow" submit={<Save reading={reading} sending={sending} done={done} />}>
        <Field label="O que você quer guardar">
          <textarea
            ref={text}
            data-focus={toExpiry ? undefined : ""}
            name="text"
            defaultValue={start?.purchase ? `Garantia de ${start.purchase.description}` : undefined}
            rows={toExpiry ? 3 : 5}
            aria-required
            className={inputClass}
          />
        </Field>
        {start?.purchase ? <input type="hidden" name="transaction_id" value={start.purchase.id} /> : null}
        <Files choice={choice} done={done} />
        {toExpiry ? <ExpiryFields expires={null} warn={WARN} focus /> : null}
        <WhoseField value={start ? "household" : "private"} />
        <AboutFields title="" kind={began.kind} area={began.area} at={began.at} people={[]} work={{ company: null, asker: "", due: null, meeting: false, done: false, companies }} visibility={start ? "household" : "private"} began={began} today={now.slice(0, 10)} expiry={toExpiry ? undefined : { expires: null, warn: WARN }} />
        <ToTalk list={list} />
      </NoticeForm>
    </div>
  );
}

function Files({ choice, done }: { choice: React.ComponentProps<typeof ChosenFiles>["choice"]; done: boolean }) {
  const { pending } = useFormStatus();
  return <ChosenFiles choice={choice} fixed={pending || done} />;
}

function Save({ reading, sending, done }: { reading: boolean; sending: string | null; done: boolean }) {
  const { pending } = useFormStatus();
  return (
    <WorkButton type="submit" kind="primary" pending={pending || reading || done} waiting={sending ?? (reading ? "Lendo…" : "Guardando…")} className="min-h-field">
      Guardar
    </WorkButton>
  );
}

/** The other way to keep something: the form gives its place back to the list, and the conversation opens over it. */
function ToTalk({ list }: { list: string }) {
  const router = useRouter();
  const { open } = useTalk();
  return (
    <LeaveButton
      then={() => {
        // The address first: the sheet of a phone puts an entry of its own in the history, over this one.
        history.replaceState(null, "", list);
        open({ to: "write", fresh: true });
        startTransition(() => router.refresh());
      }}
      aria-haspopup="dialog"
      className={`self-start ${button.tonal}`}
    >
      Prefere contar na conversa?
    </LeaveButton>
  );
}
