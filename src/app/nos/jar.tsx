"use client";

import { useEffect, useLayoutEffect, useRef, useState, useTransition } from "react";
import { button } from "@/components/button";
import { DoneLine, OFFLINE, useSay } from "@/components/done-line";
import { IconButton } from "@/components/icon-button";
import { Icon, Spinner } from "@/components/icons";
import { Again, Notice } from "@/components/notice";
import { FoldedPaper, Paper } from "@/components/paper";
import { Surface } from "@/components/surface";
import { formOf } from "@/components/tick";
import { another } from "@/lib/moments";
import { counted } from "@/lib/text";
import { markJar, openJar } from "./actions";

/** A moment whose paper is in the jar. `month`: all that the folded paper shows. `at`: when it went in. */
type JarPaper = Awaited<ReturnType<typeof openJar>>[number];

const put = (id: string, inJar: boolean, at = "") => markJar(null, formOf({ id, in_jar: inJar ? "1" : "0", at })).catch(() => OFFLINE);

/** "O potinho", a small card of the year: how many papers are in it, which is all that the page knows of them, and the way to them. */
export function JarButton({ year, count }: { year: number; count: number }) {
  const [open, setOpen] = useState(false);
  const jar = useRef<HTMLButtonElement>(null);
  return (
    <>
      <Surface as="button" room="p-3" ref={jar} type="button" aria-haspopup="dialog" onClick={() => setOpen(true)} className="press flex min-w-0 items-center gap-3 text-left">
        <Jar papers={count} className="h-10 w-8 shrink-0" />
        <span className="flex min-w-0 flex-col wrap-anywhere">
          <span className="font-semibold">O potinho</span>
          <span className="text-meta text-muted">{count > 0 ? counted(count, "guardado", "guardados") : "vazio"}</span>
        </span>
      </Surface>
      {open ? (
        <OpenJar
          year={year}
          count={count}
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
 * The jar, over the whole app, which asks for its papers: they are folded, each showing only its month, until one is opened. What was opened is
 * known only here, so that all of them are folded again when it closes.
 */
function OpenJar({ year, count, closed }: { year: number; count: number; closed: () => void }) {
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
  /** Null until they are here. An empty jar has nothing to ask for. */
  const [read, setRead] = useState<JarPaper[] | "failed" | null>(count === 0 ? [] : null);
  const [tries, setTries] = useState(0);
  const papers = Array.isArray(read) ? read : [];
  const held = Array.isArray(read) ? read.length : count;
  /** As it is now, for this member and the other; what cannot be read is `kept` as it was here. */
  const again = async (kept: JarPaper[]) => setRead(await openJar(year).catch(() => kept));
  const folded = papers.filter((p) => !open.has(p.id));

  useEffect(() => {
    if (count === 0 && tries === 0) return;
    let gone = false;
    const keep = (those: JarPaper[] | "failed") => {
      if (!gone) setRead(those);
    };
    openJar(year).then(keep, () => keep("failed"));
    return () => {
      gone = true;
    };
    // Once for each opening, and for each time that it is tried again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tries]);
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
      if (!error) await again(papers.filter((x) => x !== p));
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
      if (!error) await again([...papers, p]);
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
      className="m-0 h-dvh max-h-none w-full max-w-none flex-col overflow-hidden bg-night pt-(--safe-top) pb-(--safe-bottom) text-on-night open:flex"
    >
      <div className="flex min-h-control shrink-0 items-center justify-between gap-3 px-4 pt-3">
        <p className="text-label">Retrospectiva · {year}</p>
        <IconButton name="Fechar" icon="close" onClick={() => box.current?.close()} className="-mr-2" />
      </div>

      <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain px-4 pb-6">
        <div className="mx-auto flex w-full max-w-xl flex-col items-center gap-5">
          <div className="flex flex-col items-center gap-1 text-center">
            <Jar papers={held} inverted />
            <h2 ref={heading} tabIndex={-1} className="pt-2 text-title-1 outline-none">
              O potinho
            </h2>
            {papers.length > 0 ? <p>{folded.length > 0 ? counted(folded.length, "papel dobrado", "papéis dobrados") : "Nenhum papel dobrado"}</p> : null}
          </div>
          {read === null ? (
            <p role="status" className="flex items-center gap-2">
              <Spinner size={18} />
              Um momento…
            </p>
          ) : read === "failed" ? (
            <Notice
              kind="danger"
              role="alert"
              action={
                <Again
                  onPress={() => {
                    setRead(null);
                    setTries(tries + 1);
                  }}
                />
              }
            >
              Não consegui abrir o potinho agora.
            </Notice>
          ) : papers.length > 0 ? (
            <>
              <div className="flex w-full flex-wrap gap-3 *:flex-1">
                <button type="button" aria-disabled={folded.length === 0} onClick={draw} className={`${button.secondary} border-on-night!`}>
                  <Icon name="shuffle" size={20} />
                  Tirar um papel
                </button>
                <button type="button" aria-disabled={folded.length === 0} onClick={() => folded.length > 0 && unfold(folded.map((p) => p.id))} className={`${button.secondary} border-on-night! bg-night! text-on-night!`}>
                  Abrir todos
                </button>
              </div>
              <ul className="grid w-full grid-flow-dense grid-cols-2 gap-4 py-1">
                {papers.map((p, i) =>
                  open.has(p.id) ? (
                    <li key={p.id} className="col-span-2 min-w-0">
                      <Paper size="large" words={p} data-paper={p.id} className="animate-paper outline-offset-4">
                        <div className="-mb-3 flex flex-wrap items-center justify-between gap-x-4 *:focus-visible:outline-ink!">
                          <button type="button" onClick={() => fold(p.id)} className={button.tonal}>
                            Dobrar de novo
                          </button>
                          <button type="button" aria-disabled={moving} aria-busy={leaving === p.id} onClick={() => takeOut(p)} className={button.tonal}>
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
function Jar({ papers, inverted = false, className = "h-22 w-18" }: { papers: number; inverted?: boolean; className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 72 88" className={className}>
      <path d={GLASS} className={inverted ? "fill-night" : "fill-card"} />
      {LYING.slice(0, papers).map(([x, y, lean]) => (
        <rect key={x} x={x} y={y} width="16" height="12" rx="1.5" transform={`rotate(${lean} ${x + 8} ${y + 6})`} strokeWidth="1.5" className="fill-note stroke-ink" />
      ))}
      <path d={GLASS} strokeWidth="3" className={`fill-none ${inverted ? "stroke-on-night" : "stroke-ink"}`} />
      <rect x="11" y="4" width="50" height="14" rx="4" className={inverted ? "fill-on-night" : "fill-ink"} />
    </svg>
  );
}
