"use client";

import { useEffect, useLayoutEffect, useRef, useState, useTransition } from "react";
import { button } from "@/components/button";
import { DoneLine, OFFLINE, useSay } from "@/components/done-line";
import { Icon, Spinner } from "@/components/icons";
import { Notice } from "@/components/notice";
import { FoldedPaper, Paper, type PaperWords } from "@/components/paper";
import { formOf } from "@/components/tick";
import { another } from "@/lib/moments";
import { counted } from "@/lib/text";
import { markJar } from "./actions";

/** A moment whose paper is in the jar. `month`: all that the folded paper shows. `at`: when it went in. */
export type JarPaper = PaperWords & { month: string; at: string };

const put = (id: string, inJar: boolean, at = "") => markJar(null, formOf({ id, in_jar: inJar ? "1" : "0", at })).catch(() => OFFLINE);

/** The jar in the head of the year: how many papers are in it, and the way to them. */
export function JarButton({ year, papers }: { year: number; papers: JarPaper[] }) {
  const [open, setOpen] = useState(false);
  const jar = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button ref={jar} type="button" aria-haspopup="dialog" onClick={() => setOpen(true)} className="flex shrink-0 cursor-pointer flex-col items-center gap-1 rounded-card border border-control bg-white px-3 py-2">
        <Jar papers={papers.length} />
        <span className="flex items-center gap-1 text-label">
          <span className="sr-only">Abrir o potinho: </span>
          {papers.length > 0 ? `${papers.length} no potinho` : "potinho vazio"}
          <Icon name="right" size={18} />
        </span>
      </button>
      {open ? (
        <OpenJar
          year={year}
          papers={papers}
          closed={() => {
            setOpen(false);
            jar.current?.focus({ preventScroll: true });
          }}
        />
      ) : null}
    </>
  );
}

/**
 * The jar, over the whole app: its papers folded, each showing only its month, until one is opened. What was opened is
 * known only here, so that all of them are folded again when it closes.
 */
function OpenJar({ year, papers, closed }: { year: number; papers: JarPaper[]; closed: () => void }) {
  const box = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const [drawn, setDrawn] = useState<string | null>(null);
  /** The paper that the keyboard goes to once it is in its new place; "" for the heading. */
  const aim = useRef<string | null>(null);
  const [out, setOut] = useState<JarPaper | { error: string } | null>(null);
  const [leaving, setLeaving] = useState<string | null>(null);
  const [moving, start] = useTransition();
  const say = useSay();
  const folded = papers.filter((p) => !open.has(p.id));

  useLayoutEffect(() => {
    box.current?.showModal();
    heading.current?.focus();
  }, []);
  useEffect(() => {
    if (moving || aim.current === null) return;
    const paper = aim.current ? box.current?.querySelector<HTMLElement>(`[data-paper="${CSS.escape(aim.current)}"]`) : null;
    aim.current = null;
    (paper ?? heading.current)?.focus({ preventScroll: true });
    paper?.scrollIntoView({ block: "nearest" });
  });

  const unfold = (ids: string[]) => {
    setOpen(new Set([...open, ...ids]));
    aim.current = ids[0];
  };
  const fold = (id: string) => {
    setOpen(new Set([...open].filter((x) => x !== id)));
    aim.current = id;
  };
  const draw = () => {
    const id = another(folded.map((p) => p.id), drawn);
    if (!id) return;
    setDrawn(id);
    unfold([id]);
  };
  const takeOut = (p: JarPaper) => {
    if (moving) return;
    const at = papers.indexOf(p);
    const next = papers[at + 1] ?? papers[at - 1];
    setLeaving(p.id);
    setOut(null);
    start(async () => {
      const error = await put(p.id, false);
      setLeaving(null);
      setOut(error ? { error } : p);
      if (error) return;
      setOpen(new Set([...open].filter((x) => x !== p.id)));
      aim.current = next?.id ?? "";
    });
  };
  const putBack = (p: JarPaper) => {
    if (moving) return;
    start(async () => {
      const error = await put(p.id, true, p.at);
      setOut(error ? { error } : null);
      if (!error) aim.current = p.id;
    });
  };

  return (
    <dialog
      ref={box}
      data-whole
      aria-label="O potinho"
      onClose={() => {
        // The way back of the last paper taken out goes on in the page.
        if (out && "id" in out) say({ text: "Fora do potinho.", undo: () => put(out.id, true, out.at) });
        closed();
      }}
      // What the page has open under it would close too.
      onKeyDown={(e) => e.key === "Escape" && e.stopPropagation()}
      className="m-0 h-dvh max-h-none w-full max-w-none flex-col overflow-hidden bg-ink pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] text-white open:flex"
    >
      <div className="flex min-h-11 shrink-0 items-center justify-between gap-3 px-4 pt-3">
        <p className="text-label">Retrospectiva · {year}</p>
        <button type="button" aria-label="Fechar" onClick={() => box.current?.close()} className="-mr-2 grid size-11 shrink-0 cursor-pointer place-items-center rounded-full">
          <Icon name="close" />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain px-4 pb-6">
        <div className="mx-auto flex w-full max-w-xl flex-col items-center gap-5">
          <div className="flex flex-col items-center gap-1 text-center">
            <Jar papers={papers.length} inverted />
            <h2 ref={heading} tabIndex={-1} className="pt-2 text-display outline-none">
              O potinho
            </h2>
            {papers.length > 0 ? <p>{folded.length > 0 ? counted(folded.length, "papel dobrado", "papéis dobrados") : "Nenhum papel dobrado"}</p> : null}
          </div>
          {papers.length > 0 ? (
            <>
              <div className="flex w-full flex-wrap gap-3 *:flex-1">
                <button type="button" aria-disabled={folded.length === 0} onClick={draw} className={`cursor-pointer ${button.secondary} border-white!`}>
                  <Icon name="shuffle" size={20} />
                  Tirar um papel
                </button>
                <button type="button" aria-disabled={folded.length === 0} onClick={() => folded.length > 0 && unfold(folded.map((p) => p.id))} className={`cursor-pointer ${button.secondary} border-white! bg-ink! text-white!`}>
                  Abrir todos
                </button>
              </div>
              <ul className="grid w-full grid-flow-dense grid-cols-2 gap-4 py-1">
                {papers.map((p, i) =>
                  open.has(p.id) ? (
                    <li key={p.id} className="col-span-2 min-w-0">
                      <Paper size="large" words={p} data-paper={p.id} className="animate-paper outline-offset-4">
                        <div className="-mb-3 flex flex-wrap items-center justify-between gap-x-4 *:cursor-pointer *:focus-visible:outline-ink!">
                          <button type="button" onClick={() => fold(p.id)} className={button.text}>
                            Dobrar de novo
                          </button>
                          <button type="button" aria-disabled={moving} aria-busy={leaving === p.id} onClick={() => takeOut(p)} className={button.text}>
                            {leaving === p.id ? <Spinner size={16} /> : null}
                            Tirar do potinho
                          </button>
                        </div>
                      </Paper>
                    </li>
                  ) : (
                    <li key={p.id} className="min-w-0">
                      <FoldedPaper month={p.month} position={i} data-paper={p.id} onOpen={() => unfold([p.id])} />
                    </li>
                  ),
                )}
              </ul>
              <p className="text-center text-meta">Nada fica aberto: quando o potinho fecha, todos os papéis voltam a ficar dobrados.</p>
            </>
          ) : (
            <p className="text-center">O potinho está vazio. Quando o papel de um momento for para o pote de casa, marque “pôr no potinho” nele.</p>
          )}
        </div>
      </div>

      <div role="status" className={out ? "mx-auto w-full max-w-xl shrink-0 px-4 py-3" : ""}>
        {out && "error" in out ? <Notice kind="danger">{out.error}</Notice> : null}
        {out && "id" in out ? <DoneLine text="Fora do potinho." undoing={moving} undo={() => putBack(out)} className="border border-control" /> : null}
      </div>
    </dialog>
  );
}

/** Where each paper lies in the jar: its corner and how it leans. */
const LYING = [
  [17, 66, -8],
  [37, 65, 12],
  [26, 53, 5],
  [42, 49, -14],
  [15, 45, 18],
];
const GLASS = "M16 18c0 5-8 7-8 16v40a10 10 0 0 0 10 10h36a10 10 0 0 0 10-10V34c0-9-8-11-8-16";

/** The jar at home, with a small paper for each moment whose paper is in it, five at most. The words near it say how many. `inverted`: on ink. */
function Jar({ papers, inverted = false }: { papers: number; inverted?: boolean }) {
  return (
    <svg aria-hidden viewBox="0 0 72 88" className="h-22 w-18">
      <path d={GLASS} className={inverted ? "fill-ink" : "fill-white"} />
      {LYING.slice(0, papers).map(([x, y, lean]) => (
        <rect key={x} x={x} y={y} width="16" height="12" rx="1.5" transform={`rotate(${lean} ${x + 8} ${y + 6})`} strokeWidth="1.5" className="fill-note stroke-ink" />
      ))}
      <path d={GLASS} strokeWidth="3" className={`fill-none ${inverted ? "stroke-white" : "stroke-ink"}`} />
      <rect x="11" y="4" width="50" height="14" rx="4" className={inverted ? "fill-white" : "fill-ink"} />
    </svg>
  );
}
