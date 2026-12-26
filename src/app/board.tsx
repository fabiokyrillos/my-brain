"use client";

import { useState } from "react";
import { Block, Empty, Row, Rows, WaysBack } from "@/components/block";
import { button } from "@/components/button";
import { DeleteForm } from "@/components/delete-form";
import { EditDialog } from "@/components/edit-dialog";
import { Checked, inputClass } from "@/components/fields";
import { NoticeForm } from "@/components/notice-form";
import { SubmitButton } from "@/components/submit-button";
import { Surface } from "@/components/surface";
import { Tick } from "@/components/tick";
import { addNote, editNote, putNoteBack, removeNote } from "./actions";

/** `foot`: who and when, in words. */
type Shown = { id: string; content: string; foot: string };

/** The form of a new note, which "Dia livre" opens too. */
export function NewNote({ max }: { max: number }) {
  return (
    <NoticeForm action={addNote} submit={<SubmitButton className="self-end">Anotar</SubmitButton>}>
      <Checked>
        <textarea data-focus name="content" required maxLength={max} rows={4} aria-label="Nova nota no mural" className={inputClass} />
      </Checked>
    </NoticeForm>
  );
}

/** "Mural": the notes on the board, one card each, and the ticked ones behind a button. */
export function Board({ open, ticked, tickedCount, max }: { open: Shown[]; ticked: Shown[]; tickedCount: number; max: number }) {
  const [showTicked, setShowTicked] = useState(false);
  const opens = { label: "Nova nota", form: <NewNote max={max} /> };
  const words = (n: Shown) => (
    <div className="min-w-0 flex-1 py-1 whitespace-pre-wrap wrap-anywhere">
      <span data-words>{n.content}</span>
      <span className="inline-block w-full text-meta text-muted">{n.foot}</span>
    </div>
  );

  return (
    <Block
      id="mural"
      title="Mural"
      opens={open.length > 0 ? opens : undefined}
    >
      {open.length === 0 ? (
        <Empty title="Nenhum recado." opens={{ ...opens, look: "button" }}>
          O que vocês dois precisam ver ao abrir o app fica aqui.
        </Empty>
      ) : null}
      {open.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {open.map((n) => (
            <Surface as="li" on="paper" room="py-1 pr-1 pl-2" key={n.id}>
              <div className="flex items-start gap-1">
                <Tick kind="note" id={n.id} title={n.content} />
                <div className="min-w-0 flex-1">{words(n)}</div>
                <EditDialog
                  look="edit"
                  name={`Editar: ${n.content}`}
                  title="Editar nota"
                  action={editNote}
                  fields={
                    <>
                      <input type="hidden" name="id" value={n.id} />
                      <Checked>
                        <textarea data-focus name="content" defaultValue={n.content} required maxLength={max} rows={4} aria-label="Texto da nota" className={inputClass} />
                      </Checked>
                    </>
                  }
                />
              </div>
            </Surface>
          ))}
        </ul>
      ) : null}

      {tickedCount > 0 ? (
        <button type="button" onClick={() => setShowTicked(!showTicked)} aria-expanded={showTicked} className={`self-start ${button.tonal}`}>
          {showTicked ? "Esconder concluídas" : `Ver concluídas (${tickedCount})`}
        </button>
      ) : null}
      {showTicked && tickedCount > 0 ? (
        <Rows label="Notas concluídas">
          {ticked.map((n) => (
            <Row
              key={n.id}
              done
              title={words(n)}
              foot={
                <WaysBack>
                  <NoticeForm action={putNoteBack} submit={<SubmitButton kind="tonal">Voltar ao mural</SubmitButton>}>
                    <input type="hidden" name="id" value={n.id} />
                  </NoticeForm>
                  <DeleteForm action={removeNote} id={n.id} />
                </WaysBack>
              }
            />
          ))}
          {tickedCount > ticked.length ? <Row quiet title={<span className="text-meta">Só as {ticked.length} mais recentes aparecem aqui.</span>} /> : null}
        </Rows>
      ) : null}
    </Block>
  );
}
