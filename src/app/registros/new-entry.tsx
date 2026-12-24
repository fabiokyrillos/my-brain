"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { startTransition, useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { undoEntry } from "@/app/actions";
import { BackLink } from "@/components/back-link";
import { button } from "@/components/button";
import { LeaveButton } from "@/components/dialog";
import { sayOn } from "@/components/done-line";
import { Field, inputClass } from "@/components/fields";
import { Icon } from "@/components/icons";
import { useAskToLeave } from "@/components/leave";
import { LeavePage } from "@/components/leave-page";
import { LinkPending } from "@/components/link-pending";
import { Notice } from "@/components/notice";
import { NoticeForm, type NoticeAction } from "@/components/notice-form";
import { useTalk } from "@/components/shell";
import { WorkButton } from "@/components/submit-button";
import { formOf } from "@/components/tick";
import { SUMMARY_MAX, textProblem } from "@/lib/entries";
import { type Start, WARN, purchaseWords } from "@/lib/expiries";
import { savedWithout } from "@/lib/files";
import { AboutFields } from "./about-fields";
import { createEntry } from "./actions";
import { ChosenFiles, useChosenFiles } from "./add-files";
import { sendParts } from "./file-parts";

/**
 * "Novo registro": a record written by hand, in the place where one opens. Nothing of it goes to the conversation. The
 * record is saved first; then its files go one by one, and its page opens and says when some of them did not. `list`:
 * the address of the list it was opened from; `now`: the local minute, where "Quando" starts; `start`: it was opened for
 * something that expires, of the house or of a purchase, and the focus starts on its day.
 */
export function NewEntry({ list, now, start }: { list: string; now: string; start: Start | null }) {
  return (
    <LeavePage keeps={{ path: "/registros", param: "novo" }}>
      <article className="flex min-w-0 flex-col gap-4 narrow:grow">
        <div>
          <BackLink href={list} stay className="wide:hidden">
            Registros
          </BackLink>
          <div className="flex min-h-11 items-center justify-between gap-3">
            <h1>Novo registro</h1>
            <Link href={list} scroll={false} aria-label="Fechar o formulário" title="Fechar o formulário" className="relative -mr-2 grid size-11 shrink-0 place-items-center rounded-full narrow:hidden">
              <Icon name="close" />
              <LinkPending />
            </Link>
          </div>
          {start?.purchase ? <p className="wrap-anywhere text-muted">Da compra: {purchaseWords(start.purchase, now)}</p> : null}
        </div>
        <Form list={list} now={now} start={start} />
      </article>
    </LeavePage>
  );
}

function Form({ list, now, start }: { list: string; now: string; start: Start | null }) {
  const router = useRouter();
  const box = useRef<HTMLDivElement>(null);
  const text = useRef<HTMLTextAreaElement>(null);
  /** Why the text was not taken. */
  const [problem, setProblem] = useState<string | null>(null);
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
        const wrong = textProblem(text.current?.value ?? "");
        setProblem(wrong);
        if (!wrong && !reading) return;
        e.preventDefault();
        if (wrong) text.current?.focus();
      }}
    >
      <NoticeForm strip="pane" action={save} className="flex min-w-0 flex-col gap-3 narrow:grow" submit={<Save reading={reading} sending={sending} done={done} />}>
        <div className="flex flex-col gap-1.5">
          <Field label="O que você quer guardar">
            <textarea
              ref={text}
              data-focus={toExpiry ? undefined : ""}
              name="text"
              defaultValue={start?.purchase ? `Garantia de ${start.purchase.description}` : undefined}
              rows={6}
              aria-required
              aria-invalid={problem !== null}
              aria-describedby={problem ? "texto-problema" : undefined}
              onInput={() => problem && setProblem(null)}
              className={inputClass}
            />
          </Field>
          {problem ? (
            <div id="texto-problema">
              <Notice kind="danger" role="alert">
                {problem}
              </Notice>
            </div>
          ) : null}
        </div>
        <div className="flex flex-col gap-1.5">
          <Field label="Resumo (opcional)">
            <input name="summary" maxLength={SUMMARY_MAX} autoComplete="off" aria-describedby="resumo-para-que" className={inputClass} />
          </Field>
          <p id="resumo-para-que" className="text-meta text-muted">
            Vira o título do registro. Sem ele, o título é o próprio texto.
          </p>
        </div>
        {start?.purchase ? <input type="hidden" name="transaction_id" value={start.purchase.id} /> : null}
        <AboutFields kind={start ? "fact" : "note"} area={start && !start.purchase ? "home" : null} at={now} visibility={start ? "household" : "private"} expires={null} warn={WARN} people={[]} focus={toExpiry} />
        <Files choice={choice} done={done} />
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
    <WorkButton type="submit" kind="primary" pending={pending || reading || done} waiting={sending ?? (reading ? "Lendo…" : "Salvando…")} className="min-h-12">
      Salvar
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
      className={`cursor-pointer self-start ${button.text}`}
    >
      Prefere contar na conversa?
    </LeaveButton>
  );
}
