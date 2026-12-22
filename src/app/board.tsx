"use client";

import { useOptimistic, useState, useTransition } from "react";
import { ConfirmButton } from "@/components/confirm-button";
import { inputClass } from "@/components/fields";
import { NoticeForm } from "@/components/notice-form";
import { SubmitButton } from "@/components/submit-button";
import { addNote, editNote, putNoteBack, removeNote, tickOff } from "./actions";

/** `foot`: who and when, in words. */
type Shown = { id: string; content: string; foot: string };

const link = "shrink-0 text-xs text-neutral-600 underline";
const line = "min-w-0 flex-1 whitespace-pre-wrap wrap-anywhere";
const send = "shrink-0 rounded-md bg-neutral-900 px-3 py-1.5 text-sm text-white";

/** "Mural": the notes on the board, a box to add one, and the ticked ones behind a button. A tick shows before the answer comes. */
export function Board({ open, ticked, tickedCount, max }: { open: Shown[]; ticked: Shown[]; tickedCount: number; max: number }) {
  const [notes, takeOff] = useOptimistic(open, (all, id: string) => all.filter((n) => n.id !== id));
  const [, start] = useTransition();
  const [failed, setFailed] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [showTicked, setShowTicked] = useState(false);

  const tick = (id: string) =>
    start(async () => {
      takeOff(id);
      setFailed(await tickOff(id).then(() => false, () => true));
    });

  return (
    <section id="mural" className="flex scroll-mt-28 flex-col gap-1 text-sm">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-base font-medium">Mural</h2>
        {tickedCount > 0 ? (
          <button type="button" onClick={() => setShowTicked(!showTicked)} aria-expanded={showTicked} className={link}>
            Concluídas ({tickedCount})
          </button>
        ) : null}
      </div>
      {failed ? (
        <p role="status" className="text-amber-800">
          Não consegui concluir a nota. Confira a conexão e tente de novo.
        </p>
      ) : null}
      {notes.length > 0 ? (
        <ul className="flex flex-col">
          {notes.map((n) =>
            editing === n.id ? (
              <li key={n.id} className="py-1">
                <NoticeForm
                  keep
                  action={async (previous, form) => {
                    const notice = await editNote(previous, form);
                    if (!notice) setEditing(null);
                    return notice;
                  }}
                  className="flex flex-col gap-2"
                >
                  <input type="hidden" name="id" value={n.id} />
                  <textarea name="content" defaultValue={n.content} required maxLength={max} rows={2} autoFocus aria-label="Texto da nota" className={inputClass} />
                  <div className="flex items-center justify-end gap-3">
                    <button type="button" onClick={() => setEditing(null)} className={link}>
                      Cancelar
                    </button>
                    <SubmitButton className={send}>Salvar</SubmitButton>
                  </div>
                </NoticeForm>
              </li>
            ) : (
              <li key={n.id} className="flex items-start">
                <button type="button" onClick={() => tick(n.id)} aria-label={`Concluir: ${n.content}`} className="-ml-2 grid size-9 shrink-0 place-items-center">
                  <span className="size-5 rounded-full border-2 border-neutral-400" />
                </button>
                <p className={`${line} py-2`}>
                  {n.content} <span className="text-xs text-neutral-500">· {n.foot}</span>
                </p>
                <button type="button" onClick={() => setEditing(n.id)} aria-label={`Editar: ${n.content}`} className={`${link} py-2.5 pl-3`}>
                  Editar
                </button>
              </li>
            ),
          )}
        </ul>
      ) : null}
      <NoticeForm action={addNote} keep className="flex flex-wrap items-center gap-2">
        <input name="content" required maxLength={max} placeholder="Nova nota" aria-label="Nova nota no mural" autoComplete="off" className={`${inputClass} flex-1 basis-40`} />
        <SubmitButton className={send}>Anotar</SubmitButton>
      </NoticeForm>

      {showTicked && tickedCount > 0 ? (
        <ul aria-label="Notas concluídas" className="mt-1 flex flex-col divide-y divide-neutral-200 rounded-lg border border-neutral-200 px-3">
          {ticked.map((n) => (
            <li key={n.id} className="flex flex-col gap-1 py-2">
              <p className={`${line} text-neutral-600`}>
                {n.content} <span className="text-xs text-neutral-500">· {n.foot}</span>
              </p>
              <div className="flex items-center justify-between gap-3">
                <form action={putNoteBack}>
                  <input type="hidden" name="id" value={n.id} />
                  <SubmitButton className={link}>Voltar ao mural</SubmitButton>
                </form>
                <form action={removeNote}>
                  <input type="hidden" name="id" value={n.id} />
                  <ConfirmButton />
                </form>
              </div>
            </li>
          ))}
          {tickedCount > ticked.length ? <li className="py-2 text-xs text-neutral-500">Só as {ticked.length} mais recentes aparecem aqui.</li> : null}
        </ul>
      ) : null}
    </section>
  );
}
