"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Row, Rows, WaysBack } from "@/components/block";
import { button } from "@/components/button";
import { DeleteForm, making } from "@/components/delete-form";
import { EditDialog } from "@/components/edit-dialog";
import { Checked, inputClass } from "@/components/fields";
import { IconButton } from "@/components/icon-button";
import { NoticeForm } from "@/components/notice-form";
import { Closing, Sheet, WholeSheet, useSheet } from "@/components/sheet";
import { SubmitButton } from "@/components/submit-button";
import { Surface } from "@/components/surface";
import { Tick } from "@/components/tick";
import { useLeave } from "@/components/leave";
import { useSay } from "@/components/done-line";
import { addNote, editNote, putNoteBack, removeNote } from "./actions";

/** `who`: who wrote it; `foot`: who and when, in words. */
type Shown = { id: string; content: string; who: string | null; foot: string };

const make = making(addNote, removeNote);

/** What makes a note: the "+" of the paper, or, with nothing on the board, a quiet line. */
function NewNote({ max, line = false }: { max: number; line?: boolean }) {
  const { open, opener, show, closed } = useSheet();
  const remember = useLeave(opener);
  const say = useSay();
  return (
    <>
      {line ? (
        <button ref={opener} type="button" aria-haspopup="dialog" onClick={(e) => show(e.currentTarget)} className="press flex min-h-control flex-1 items-center justify-between gap-3 rounded-field text-left text-label font-normal text-muted">
          Deixar um recado
          <span aria-hidden className="grid size-icon place-items-center text-title-1 leading-none">
            +
          </span>
        </button>
      ) : (
        <IconButton ref={opener} name="Novo recado" icon="plus" aria-haspopup="dialog" onClick={(e) => show(e.currentTarget)} className="z-over" />
      )}
      {open ? (
        <Sheet title="Novo recado" closed={closed} opener={opener}>
          <Closing
            said={(done) => {
              remember();
              say(done);
            }}
          >
            <WholeSheet value>
              <NoticeForm action={make} submit={<SubmitButton className="self-end">Anotar</SubmitButton>}>
                <Checked>
                  <textarea data-focus name="content" required maxLength={max} rows={4} aria-label="Novo recado no mural" className={inputClass} />
                </Checked>
              </NoticeForm>
            </WholeSheet>
          </Closing>
        </Sheet>
      ) : null}
    </>
  );
}

/** The words of a note, cut at twelve lines, with "Ver tudo". A screen reader has them all from the start. */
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
  return (
    <>
      <span ref={words} data-words className={`whitespace-pre-wrap ${open ? "block" : "line-clamp-[12]"}`}>
        {children}
      </span>
      {long ? (
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className={`my-1 ${button.tonal}`}>
          {open ? "Ver menos" : "Ver tudo"}
        </button>
      ) : null}
    </>
  );
}

const Initial = ({ who }: { who: string | null }) => (
  <span aria-hidden className="grid size-6.5 shrink-0 place-items-center rounded-full bg-ink/10 text-meta font-bold uppercase">
    {[...(who ?? "?")][0]}
  </span>
);

/** The board as one paper: its latest note, how many more there are and "+". Pressed, all of them are there, whole, with what each has to be done to it, and the ticked ones behind a button. */
export function Board({ open: notes, ticked, tickedCount, max }: { open: Shown[]; ticked: Shown[]; tickedCount: number; max: number }) {
  const [open, setOpen] = useState(false);
  const [showTicked, setShowTicked] = useState(false);
  const all = useRef<HTMLDivElement>(null);
  const paper = useRef<HTMLButtonElement>(null);
  const turned = useRef(false);
  // What was pressed is gone: the focus goes to what came in its place.
  useEffect(() => {
    if (turned.current) (open ? all.current : paper.current)?.focus({ preventScroll: true });
    turned.current = false;
  }, [open]);
  const turn = (to: boolean) => {
    turned.current = true;
    setOpen(to);
    if (!to) setShowTicked(false);
  };

  const [latest] = notes;
  if (!open) {
    return (
      <section id="mural" aria-label="Mural">
        {latest ? (
          <Surface on="paper" pressable room="py-3 pr-1 pl-3.5" className={`flex items-start gap-2.5 ${notes.length > 1 ? "peeking" : ""}`}>
            <Initial who={latest.who} />
            <button ref={paper} type="button" aria-expanded={false} onClick={() => turn(true)} className="min-w-0 flex-1 text-left stretch">
              <span className="sr-only">Mural. {latest.foot}: </span>
              <span className="line-clamp-2 wrap-anywhere desk:line-clamp-4">{latest.content}</span>
              {notes.length > 1 ? <span className="sr-only">. Mais {notes.length - 1}</span> : null}
            </button>
            {notes.length > 1 ? (
              <span aria-hidden className="mt-0.5 rounded-full bg-ink/10 px-2 text-meta font-bold">
                +{notes.length - 1}
              </span>
            ) : null}
            <span className="-my-2.5 shrink-0 desk:-my-1.5">
              <NewNote max={max} />
            </span>
          </Surface>
        ) : (
          <div className="flex items-center gap-2">
            <NewNote max={max} line />
            {tickedCount > 0 ? (
              <button type="button" aria-expanded={false} onClick={() => (turn(true), setShowTicked(true))} className={button.tonal}>
                Concluídos ({tickedCount})
              </button>
            ) : null}
          </div>
        )}
      </section>
    );
  }

  return (
    <section id="mural" aria-label="Mural">
      <div ref={all} tabIndex={-1} className="flex flex-col gap-2 outline-none">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-title-2">Mural</h2>
          <NewNote max={max} />
        </div>
        {notes.length > 0 ? (
          <ul aria-label="Recados" className="flex flex-col gap-2">
            {notes.map((n) => (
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
            ))}
          </ul>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <button type="button" aria-expanded onClick={() => turn(false)} className={button.tonal}>
            Fechar o mural
          </button>
          {tickedCount > 0 ? (
            <button type="button" onClick={() => setShowTicked(!showTicked)} aria-expanded={showTicked} className={button.tonal}>
              {showTicked ? "Esconder concluídos" : `Ver concluídos (${tickedCount})`}
            </button>
          ) : null}
        </div>
        {showTicked && tickedCount > 0 ? (
          <Rows label="Recados concluídos">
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
            {tickedCount > ticked.length ? <Row quiet title={<span className="text-meta">Só os {ticked.length} mais recentes aparecem aqui.</span>} /> : null}
          </Rows>
        ) : null}
      </div>
    </section>
  );
}
