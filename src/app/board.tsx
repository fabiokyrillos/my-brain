"use client";

import { useState } from "react";
import { Block, Empty } from "@/components/block";
import { button } from "@/components/button";
import { DeleteForm } from "@/components/delete-form";
import { Disclosure } from "@/components/disclosure";
import { inputClass } from "@/components/fields";
import { NoticeForm } from "@/components/notice-form";
import { SubmitButton } from "@/components/submit-button";
import { Surface } from "@/components/surface";
import { Tick } from "@/components/tick";
import { addNote, editNote, putNoteBack, removeNote } from "./actions";

/** `foot`: who and when, in words. */
type Shown = { id: string; content: string; foot: string };

/** "Mural": the notes on the board, one card each, and the ticked ones behind a button. */
export function Board({ open, ticked, tickedCount, max }: { open: Shown[]; ticked: Shown[]; tickedCount: number; max: number }) {
  const [showTicked, setShowTicked] = useState(false);
  const words = (n: Shown) => (
    <div className="min-w-0 flex-1 py-1 whitespace-pre-wrap wrap-anywhere">
      {n.content}
      <span className="inline-block w-full text-meta text-muted">{n.foot}</span>
    </div>
  );

  return (
    <Block
      id="mural"
      title="Mural"
      opens={{
        label: "Nova nota",
        form: (
          <NoticeForm action={addNote} submit={<SubmitButton className="self-end">Anotar</SubmitButton>}>
            <textarea data-focus name="content" required maxLength={max} rows={2} aria-label="Nova nota no mural" className={inputClass} />
          </NoticeForm>
        ),
      }}
    >
      {open.length === 0 ? <Empty>O mural está vazio. Toque em “Nova nota” para deixar um recado.</Empty> : null}
      {open.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {open.map((n) => (
            <Surface as="li" on="paper" room="py-1 pr-1 pl-2" key={n.id}>
              <Disclosure
                bare
                look="edit"
                label={`Editar: ${n.content}`}
                head={
                  <div className="flex items-start gap-1">
                    <Tick kind="note" id={n.id} title={n.content} />
                    {words(n)}
                  </div>
                }
              >
                <div className="pr-2 pb-1 pl-1">
                  <NoticeForm action={editNote} submit={<SubmitButton className="self-end">Salvar</SubmitButton>}>
                    <input type="hidden" name="id" value={n.id} />
                    <textarea data-focus name="content" defaultValue={n.content} required maxLength={max} rows={2} aria-label="Texto da nota" className={inputClass} />
                  </NoticeForm>
                </div>
              </Disclosure>
            </Surface>
          ))}
        </ul>
      ) : null}

      {tickedCount > 0 ? (
        <button type="button" onClick={() => setShowTicked(!showTicked)} aria-expanded={showTicked} className={`self-start ${button.text}`}>
          {showTicked ? "Esconder concluídas" : `Ver concluídas (${tickedCount})`}
        </button>
      ) : null}
      {showTicked && tickedCount > 0 ? (
        <ul aria-label="Notas concluídas" className="divide-y divide-line">
          {ticked.map((n) => (
            <li key={n.id} className="flex flex-col gap-1 py-2">
              <div className="text-muted line-through decoration-1">{words(n)}</div>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <NoticeForm action={putNoteBack} submit={<SubmitButton kind="text">Voltar ao mural</SubmitButton>}>
                  <input type="hidden" name="id" value={n.id} />
                </NoticeForm>
                <DeleteForm action={removeNote} id={n.id} />
              </div>
            </li>
          ))}
          {tickedCount > ticked.length ? <li className="py-2 text-meta text-muted">Só as {ticked.length} mais recentes aparecem aqui.</li> : null}
        </ul>
      ) : null}
    </Block>
  );
}
