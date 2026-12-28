"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { Block, Empty, Row, Rows, WaysBack } from "@/components/block";
import { button } from "@/components/button";
import { DeleteForm, making } from "@/components/delete-form";
import { EditDialog } from "@/components/edit-dialog";
import { Checked, inputClass } from "@/components/fields";
import { Fold } from "@/components/fold";
import { NoticeForm } from "@/components/notice-form";
import { SubmitButton } from "@/components/submit-button";
import { Surface } from "@/components/surface";
import { Tick } from "@/components/tick";
import { addNote, editNote, putNoteBack, removeNote } from "./actions";

/** `foot`: who and when, in words. */
type Shown = { id: string; content: string; foot: string };

/** How many notes are seen before the fold. */
const FIRST = 3;

const make = making(addNote, removeNote);

/** The form of a new note, which "Dia livre" opens too. */
export function NewNote({ max }: { max: number }) {
  return (
    <NoticeForm action={make} submit={<SubmitButton className="self-end">Anotar</SubmitButton>}>
      <Checked>
        <textarea data-focus name="content" required maxLength={max} rows={4} aria-label="Nova nota no mural" className={inputClass} />
      </Checked>
    </NoticeForm>
  );
}

/** The words of a note, cut at two lines: pressed, they are there whole. A screen reader has them all from the start. */
function Cut({ children }: { children: string }) {
  const [open, setOpen] = useState(false);
  const [long, setLong] = useState(false);
  const words = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const box = words.current;
    if (!box || open) return;
    const watch = new ResizeObserver(() => setLong(box.scrollHeight > box.clientHeight + 1));
    watch.observe(box);
    return () => watch.disconnect();
  }, [open, children]);
  const text = (
    <span ref={words} data-words className={`whitespace-pre-wrap ${open ? "block" : "line-clamp-2"}`}>
      {children}
    </span>
  );
  return long ? (
    <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="press block w-full rounded-field text-left">
      {text}
    </button>
  ) : (
    text
  );
}

/** "Mural": the latest notes on the board, one paper each, the others behind a button, and the ticked ones behind another. */
export function Board({ open, ticked, tickedCount, max }: { open: Shown[]; ticked: Shown[]; tickedCount: number; max: number }) {
  const [showTicked, setShowTicked] = useState(false);
  const opens = { label: "Recado", title: "Nova nota", named: "Nova nota", icon: "plus", look: "tonal", dock: "desk", form: <NewNote max={max} /> } as const;
  const paper = (n: Shown) => (
    <Surface as="li" on="paper" room="py-0.5 pr-1 pl-2 desk:py-1" key={n.id}>
      <div className="flex items-start gap-1">
        <Tick kind="note" id={n.id} title={n.content} />
        <div className="min-w-0 flex-1 py-0.5 wrap-anywhere">
          <Cut>{n.content}</Cut>
          <span className="block text-meta text-muted">{n.foot}</span>
        </div>
        <EditDialog
          look="edit"
          name={`Editar: ${n.content}`}
          title="Editar nota"
          action={editNote}
          before={{ id: n.id, content: n.content }}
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
  );

  return (
    <Block id="mural" title="Mural" opens={open.length > 0 ? opens : undefined}>
      {open.length === 0 ? (
        <Empty title="Nenhum recado." opens={{ ...opens, look: "button", icon: undefined, label: "Nova nota" }}>
          O que vocês dois precisam ver ao abrir o app fica aqui.
        </Empty>
      ) : null}
      {open.length > 0 ? <ul className="flex flex-col gap-1.5 desk:gap-2">{open.slice(0, FIRST).map(paper)}</ul> : null}

      {open.length > FIRST || tickedCount > 0 ? (
        <div className="flex flex-wrap gap-2">
          {open.length > FIRST ? (
            <Fold list rest label={`Ver os ${open.length} recados`}>
              <ul className="flex flex-col gap-1.5 desk:gap-2">{open.slice(FIRST).map(paper)}</ul>
            </Fold>
          ) : null}
          {tickedCount > 0 ? (
            <button type="button" onClick={() => setShowTicked(!showTicked)} aria-expanded={showTicked} className={button.tonal}>
              {showTicked ? "Esconder concluídas" : `Ver concluídas (${tickedCount})`}
            </button>
          ) : null}
        </div>
      ) : null}
      {showTicked && tickedCount > 0 ? (
        <Rows label="Notas concluídas">
          {ticked.map((n) => (
            <Row
              key={n.id}
              done
              title={
                <div className="min-w-0 flex-1 py-1 whitespace-pre-wrap wrap-anywhere">
                  <span data-words>{n.content}</span>
                  <span className="inline-block w-full text-meta text-muted">{n.foot}</span>
                </div>
              }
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
