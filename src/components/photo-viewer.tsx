"use client";

import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useId, useLayoutEffect, useRef, useState, useTransition } from "react";
import { LARGEST, SLACK, TAPPED, WHOLE, type Zoom, around, closes, fitted, held, kindOf, passes, reach, within } from "@/lib/photo-moves";
import { download } from "@/lib/shrink";
import { button } from "./button";
import { Discard, Question, useCloseSheet } from "./dialog";
import { useInView } from "./drag";
import { inputClass } from "./fields";
import { IconButton } from "./icon-button";
import { Icon } from "./icons";
import { Again, Notice } from "./notice";
import { type Layer, lay, lift } from "./over";
import { Sheet, sheetBody, useSheet } from "./sheet";
import { hasUnsaved } from "./unsaved";

/** `thumb`: its small copy, which stands in its place while it comes; `old`: a photo of the old app with no link on the page, which `original` asks for once it is on the screen. */
export type ViewedPhoto = { id: string; caption: string | null; url: string | null; thumb: string | null; bought?: boolean; old?: boolean };
/** What was changed in the viewer, by the id of the photo: the page behind has it when it closes. */
export type PhotoChanges = Record<string, { caption?: string | null; bought?: boolean; gone?: boolean }>;
/** What may be done to a photo: each answers null when it was saved, else a line for the person. */
type Acts = {
  original?: (id: string) => Promise<string | null>;
  /** The file of an old photo that the browser may not read by its link. */
  bytes?: (id: string) => Promise<Blob | null>;
  rename?: (id: string, caption: string) => Promise<string | null>;
  buy?: (id: string, bought: boolean) => Promise<string | null>;
  /** Makes it the photo of what it is of, and says so on the page: the viewer is left. */
  cover?: (id: string) => Promise<string | null>;
  remove?: (id: string) => Promise<string | null>;
};

const MOVE = "transform 240ms cubic-bezier(0.2, 0, 0, 1)";
/** Between two photos that stand side by side. */
const GAP = 16;
/** Two taps closer than this, in ms and px, are one double tap. */
const TWICE = { ms: 300, px: 32 };
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const round = "bg-night/75 text-on-night";

/**
 * The one way that the app shows a photo large: over everything, whole, on near-black, in a phone and in a computer. By
 * the finger, to the side for the next and the one before, down to close, two fingers or a double tap to make it larger;
 * by the keyboard, the arrows, Home, End and Escape. Only the photos beside the one on the screen are read ahead, and
 * nothing of a photo is in the address. `photos`: as the page has them, in their order; `first`: the one that was pressed,
 * by `opener`, which has the focus again; `of`: what they are of; `closed`: told what was changed.
 */
export function PhotoViewer({ photos: given, first, of, credit, opener, closed, original, bytes, rename, buy, cover, remove }: { photos: ViewedPhoto[]; first: string; of: string; credit?: { text: string; href: string } | null; opener?: React.RefObject<HTMLElement | null>; closed: (changes: PhotoChanges) => void } & Acts) {
  const router = useRouter();
  const [, start] = useTransition();
  // As they were when it opened: a page that is read again behind it has other links to the same files.
  const [came] = useState(given);
  const [changes, setChanges] = useState<PhotoChanges>({});
  const change = (id: string, what: PhotoChanges[string]) => setChanges((all) => ({ ...all, [id]: { ...all[id], ...what } }));
  const photos = came.filter((p) => !changes[p.id]?.gone).map((p) => ({ ...p, ...changes[p.id] }));
  const [id, setId] = useState(first);
  const at = Math.max(photos.findIndex((p) => p.id === id), 0);
  const photo = photos[at];
  const [isFirst, isLast] = [at === 0, at === photos.length - 1];
  /** How many times each was tried again: the link of the page may be older than an hour. */
  const [tries, setTries] = useState<Record<string, number>>({});
  /** The link of an old photo, once it was asked for. */
  const links = useRef(new Map<string, string>());

  const box = useRef<HTMLDialogElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const shown = useRef<HTMLDivElement>(null);
  const layer = useRef<Layer | null>(null);
  const told = useRef(false);
  const words = useId();

  const [editing, setEditing] = useState(false);
  const [typed, setTyped] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [asked, setAsked] = useState<(() => void) | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState(false);
  const menu = useSheet();

  // Ways out.

  const close = () => {
    const dialog = box.current;
    if (!dialog?.open || told.current) return;
    told.current = true;
    lift(layer.current);
    const end = () => dialog.isConnected && dialog.close();
    dialog.animate({ opacity: 0 }, { duration: still() ? 80 : 160, fill: "forwards" }).finished.then(end, end);
  };
  /** Does it, after the question when a caption was typed and not saved. */
  const leave = (then: () => void) => (hasUnsaved(box.current) ? setAsked(() => then) : then());
  const left = useEffectEvent((then?: () => void) => leave(then ?? close));
  const shut = useEffectEvent(close);
  useLayoutEffect(() => {
    told.current = false;
    box.current?.showModal();
    box.current?.querySelector<HTMLElement>("[data-close]")?.focus();
    layer.current = { leave: (then) => left(then), shut: () => shut(), opener: () => opener?.current };
    lay(layer.current);
    return () => lift(layer.current);
  }, [opener]);
  useInView(box, true);

  // Where the photo is.

  const zoom = useRef<Zoom>(WHOLE);
  const sizes = useRef(new Map<string, { width: number; height: number }>());
  const room = () => stage.current!.getBoundingClientRect();
  const whole = () => fitted(sizes.current.get(photo.id) ?? { width: 0, height: 0 }, room());
  const slide = (x: number, y: number, move = false) => {
    if (!strip.current) return;
    strip.current.style.transition = move && !still() ? MOVE : "none";
    strip.current.style.transform = x || y ? `translate3d(${x}px, ${y}px, 0)` : "";
    box.current?.style.setProperty("--gone", String(Math.min(Math.max(y / 500, 0), 0.8)));
  };
  const enlarge = (to: Zoom, move = false) => {
    zoom.current = to;
    if (!shown.current) return;
    shown.current.style.transition = move && !still() ? MOVE : "none";
    shown.current.style.transform = to.s === 1 ? "" : `translate3d(${to.x}px, ${to.y}px, 0) scale(${to.s})`;
  };
  /** From where the strip begins when another photo takes the place of this one. */
  const from = useRef(0);
  const go = (to: number, dx = 0) => {
    const place = Math.min(Math.max(to, 0), photos.length - 1);
    if (place === at) return slide(0, 0, true);
    enlarge(WHOLE);
    from.current = Math.abs(place - at) === 1 ? Math.sign(place - at) * (room().width + GAP) + dx : 0;
    setProblem(null);
    setId(photos[place].id);
  };
  const settled = useEffectEvent(() => {
    const began = from.current;
    from.current = 0;
    slide(still() ? 0 : began, 0);
    if (!began || still()) return;
    strip.current?.getBoundingClientRect();
    slide(0, 0, true);
  });
  useLayoutEffect(() => settled(), [id]);
  useEffect(() => {
    const turned = () => {
      enlarge(WHOLE);
      slide(0, 0);
    };
    addEventListener("resize", turned);
    return () => removeEventListener("resize", turned);
  }, []);

  // The fingers.

  const fingers = useRef(new Map<number, { x: number; y: number }>());
  type Move = { x: number; y: number; kind: ReturnType<typeof kindOf> | "pinch"; zoom: Zoom; apart: number; seen: { x: number; y: number; at: number }[] };
  const move = useRef<Move | null>(null);
  const tapped = useRef({ at: -1000, x: 0, y: 0 });
  /** From the middle of the window. */
  const point = (e: { clientX: number; clientY: number }) => {
    const r = room();
    return { x: e.clientX - r.left - r.width / 2, y: e.clientY - r.top - r.height / 2 };
  };
  const both = () => {
    const [a, b] = [...fingers.current.values()];
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, apart: Math.max(Math.hypot(a.x - b.x, a.y - b.y), 1) };
  };
  const down = (e: React.PointerEvent) => {
    if (editing || e.button > 0 || fingers.current.size > 1) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const here = point(e);
    fingers.current.set(e.pointerId, here);
    if (fingers.current.size === 2) {
      slide(0, 0);
      const { x, y, apart } = both();
      move.current = { x, y, apart, kind: "pinch", zoom: zoom.current, seen: [] };
    } else move.current = { ...here, apart: 0, kind: null, zoom: zoom.current, seen: [{ ...here, at: e.timeStamp }] };
  };
  const drag = (e: React.PointerEvent) => {
    const m = move.current;
    if (!m || !fingers.current.has(e.pointerId)) return;
    const here = point(e);
    fingers.current.set(e.pointerId, here);
    if (m.kind === "pinch") {
      if (fingers.current.size < 2) return;
      const { x, y, apart } = both();
      const s = Math.min(Math.max((m.zoom.s * apart) / m.apart, 1), LARGEST);
      return enlarge(within(around(m.zoom, s, m, { x, y }), whole(), room()));
    }
    m.seen = [...m.seen.slice(-4), { ...here, at: e.timeStamp }];
    const [dx, dy] = [here.x - m.x, here.y - m.y];
    const large = m.zoom.s > 1;
    // A mouse has the arrows at the sides, and moves only what is larger.
    m.kind ??= e.pointerType === "mouse" && !large ? (Math.hypot(dx, dy) < SLACK ? null : "none") : kindOf(dx, dy, large, m.zoom.y >= reach(m.zoom.s, whole(), room()).y - 1);
    if (m.kind === "side") slide(held(dx, isFirst, isLast), 0);
    if (m.kind === "down") slide(dx * 0.4, Math.max(dy, 0));
    if (m.kind === "pan") enlarge(within({ s: m.zoom.s, x: m.zoom.x + dx, y: m.zoom.y + dy }, whole(), room()));
  };
  const up = (e: React.PointerEvent, given = false) => {
    const m = move.current;
    if (!fingers.current.delete(e.pointerId) || !m) return;
    // One finger that stays after two is no move of its own.
    if (m.kind === "pinch") {
      if (fingers.current.size === 0) move.current = null;
      if (zoom.current.s < 1.05) enlarge(WHOLE, true);
      return;
    }
    move.current = null;
    const [begun, end] = [m.seen[0], m.seen[m.seen.length - 1]];
    const [dx, dy, ms] = [end.x - m.x, end.y - m.y, end.at - begun.at];
    const stopped = given || ms <= 0 || e.timeStamp - end.at > 100;
    const speed = (a: number, b: number) => (stopped ? 0 : (b - a) / ms);
    if (m.kind === "side") return go(given ? at : at + passes(dx, speed(begun.x, end.x), room().width, isFirst, isLast), held(dx, isFirst, isLast));
    if (m.kind === "down") return !given && closes(dy, speed(begun.y, end.y)) ? close() : slide(0, 0, true);
    if (m.kind || given) return;
    const last = tapped.current;
    tapped.current = { at: e.timeStamp, x: end.x, y: end.y };
    if (e.timeStamp - last.at > TWICE.ms || Math.hypot(end.x - last.x, end.y - last.y) > TWICE.px) return;
    tapped.current.at = -1000;
    enlarge(zoom.current.s > 1 ? WHOLE : within(around(WHOLE, TAPPED, end), whole(), room()), true);
  };

  const keys = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      // What the page has open under it would close too.
      e.stopPropagation();
      e.preventDefault();
      if (e.repeat || e.nativeEvent.isComposing) return;
      return leave(editing ? stopEditing : close);
    }
    if (editing || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const to = { ArrowLeft: at - 1, ArrowRight: at + 1, Home: 0, End: photos.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    go(to);
  };

  // What is done to it.

  const more = useRef<HTMLButtonElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const edit = () => {
    setTyped(photo.caption ?? "");
    setProblem(null);
    enlarge(WHOLE);
    setEditing(true);
  };
  // The button of the menu is out of sight while the field is there, and what is out of sight takes no focus.
  const edited = useRef(false);
  useEffect(() => {
    if (editing) field.current?.focus();
    else if (edited.current) more.current?.focus();
    edited.current = editing;
  }, [editing]);
  const stopEditing = () => {
    setEditing(false);
    setProblem(null);
  };
  /** Runs one thing at a time, and says in the viewer what went wrong with it. */
  const run = (work: () => Promise<string | null>, failed: string, then: () => void) => {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    start(async () => {
      const wrong = await work().catch(() => failed);
      setBusy(false);
      if (wrong) setProblem(wrong);
      else then();
    });
  };
  const save = () => {
    const caption = typed.trim();
    if (caption === (photo.caption ?? "")) return stopEditing();
    run(() => rename!(photo.id, caption), "Não consegui salvar a legenda. Confira a conexão e tente de novo.", () => {
      change(photo.id, { caption: caption || null });
      stopEditing();
    });
  };
  const bring = async () => {
    const url = links.current.get(photo.id) ?? photo.url;
    const file = (url && (await download(url))) || (await bytes?.(photo.id)) || null;
    if (!file) return "Não consegui baixar a foto. Tente de novo.";
    const href = URL.createObjectURL(file);
    const link = Object.assign(document.createElement("a"), { href, download: `foto.${{ "image/png": "png", "image/webp": "webp", "image/heic": "heic" }[file.type] ?? "jpg"}` });
    link.click();
    setTimeout(() => URL.revokeObjectURL(href), 60_000);
    return null;
  };
  const erase = () =>
    run(() => remove!(photo.id), "Não consegui excluir a foto. Tente de novo.", () => {
      const beside = photos[at + 1] ?? photos[at - 1];
      change(photo.id, { gone: true });
      if (beside) setId(beside.id);
      else close();
    });

  if (!photo) {
    // The last one was deleted, and the viewer is on its way out.
    return <dialog ref={box} data-whole aria-label="Foto" onClose={() => closed(changes)} className="m-0 h-dvh max-h-none w-full max-w-none bg-dark" />;
  }
  const place = `${at + 1} de ${photos.length}`;
  return (
    <dialog
      ref={box}
      data-whole
      aria-labelledby={words}
      onKeyDown={keys}
      onCancel={(e) => {
        if (e.target !== e.currentTarget) return;
        e.preventDefault();
        leave(editing ? stopEditing : close);
      }}
      onClose={(e) => {
        if (e.target !== e.currentTarget) return;
        lift(layer.current);
        closed(changes);
        if (opener?.current?.isConnected) opener.current.focus({ preventScroll: true });
      }}
      className="m-0 h-dvh max-h-none w-full max-w-none overflow-hidden bg-transparent text-on-night transition-opacity duration-fast backdrop:bg-transparent motion-reduce:duration-instant starting:opacity-0"
    >
      <div aria-hidden className="absolute inset-0 bg-dark opacity-[calc(1-var(--gone,0))]" />
      <div
        ref={stage}
        onPointerDown={down}
        onPointerMove={drag}
        onPointerUp={(e) => up(e)}
        onPointerCancel={(e) => up(e, true)}
        className="absolute inset-0 touch-none overflow-hidden select-none [-webkit-touch-callout:none]"
      >
        <div ref={strip} className="absolute inset-0 will-change-transform">
          {[at - 1, at, at + 1].map((i) =>
            photos[i] ? (
              <Slide
                key={photos[i].id}
                photo={photos[i]}
                here={i === at}
                shown={i === at ? shown : undefined}
                x={i - at}
                again={tries[photos[i].id] ?? 0}
                fresh={given.find((p) => p.id === photos[i].id)?.url ?? null}
                original={original}
                found={(url) => links.current.set(photos[i].id, url)}
                known={(size) => sizes.current.set(photos[i].id, size)}
                retry={() => {
                  setTries((all) => ({ ...all, [photos[i].id]: (all[photos[i].id] ?? 0) + 1 }));
                  start(() => router.refresh());
                }}
              />
            ) : null,
          )}
        </div>
      </div>

      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between gap-2 px-3 pt-[calc(var(--safe-top)+0.5rem)] opacity-[calc(1-var(--gone,0)*3)] *:pointer-events-auto">
        <IconButton look="over" name="Fechar" icon="close" data-close="" onClick={() => leave(close)} />
        {photos.length > 1 ? (
          <p aria-hidden className={`rounded-full px-3 py-1 text-label ${round}`}>
            {place}
          </p>
        ) : null}
        <IconButton ref={more} look="over" name="Mais ações" icon="more" aria-haspopup="dialog" onClick={(e) => menu.show(e.currentTarget)} className={editing ? "invisible" : ""} />
      </div>
      <p id={words} aria-live="polite" className="sr-only">
        Foto {place}
        {photo.caption ? `: ${photo.caption}` : ""}
        {photo.bought ? ", comprado" : ""}
      </p>
      {photos.length > 1 && !editing ? (
        <div className="hidden pointer-fine:contents">
          <Side name="Foto anterior" icon="left" off={isFirst} onClick={() => go(at - 1)} className="left-3" />
          <Side name="Próxima foto" icon="right" off={isLast} onClick={() => go(at + 1)} className="right-3" />
        </div>
      ) : null}

      <div className="pointer-events-none absolute inset-x-0 bottom-[calc(100%-var(--view-top,0px)-var(--view-height,100%))] max-h-[60%] overflow-y-auto over-photo px-4 pt-10 pb-[calc(var(--safe-bottom)+1rem)] opacity-[calc(1-var(--gone,0)*3)] [--under:var(--color-dark)] [&_:is(a,button,input)]:pointer-events-auto">
        <div className="mx-auto flex max-w-2xl flex-col gap-1 wrap-anywhere">
          {problem ? (
            <Notice kind="danger" role="alert">
              {problem}
            </Notice>
          ) : null}
          {editing ? (
            <form
              data-unsaved={typed.trim() === (photo.caption ?? "") ? undefined : ""}
              onSubmit={(e) => {
                e.preventDefault();
                save();
              }}
              className="flex flex-col gap-2"
            >
              <label className="flex flex-col gap-1 text-label">
                Legenda
                <input ref={field} value={typed} onChange={(e) => setTyped(e.target.value)} maxLength={300} enterKeyHint="done" className={`${inputClass} text-ink`} />
              </label>
              <div className="flex flex-wrap justify-end gap-2">
                <button type="button" onClick={() => leave(stopEditing)} className={`${button.secondary} border-on-night! bg-transparent! text-on-night!`}>
                  Cancelar
                </button>
                <button type="submit" aria-disabled={busy} aria-busy={busy} className={button.secondary}>
                  {busy ? "Salvando…" : "Salvar"}
                </button>
              </div>
            </form>
          ) : (
            <>
              {photo.caption || photo.bought ? (
                <p className="flex flex-wrap items-center gap-x-3 gap-y-1 font-semibold">
                  {photo.caption}
                  {photo.bought ? (
                    <span className="inline-flex items-center gap-1 text-label text-sun">
                      <Icon name="check" size={16} stroke={2.8} />
                      Comprado
                    </span>
                  ) : null}
                </p>
              ) : null}
              <p className="text-label font-normal">{of}</p>
              {credit ? (
                <a href={credit.href} target="_blank" rel="noopener noreferrer" className="self-start text-meta underline">
                  {credit.text}
                </a>
              ) : null}
            </>
          )}
        </div>
      </div>

      {menu.open ? (
        <Sheet title="Foto" size="fit" closed={menu.closed} opener={menu.opener}>
          <div className={sheetBody}>
            {cover ? <Do act={() => run(() => cover(photo.id), "Fiquei sem resposta. Confira a conexão e veja se a capa mudou.", close)}>Usar como capa</Do> : null}
            {rename ? <Do act={edit}>{photo.caption ? "Editar legenda" : "Escrever legenda"}</Do> : null}
            {buy ? (
              <Do act={() => run(() => buy(photo.id, !photo.bought), "Não consegui salvar. Tente de novo.", () => change(photo.id, { bought: !photo.bought }))}>{photo.bought ? "Tirar de comprados" : "Marcar como comprado"}</Do>
            ) : null}
            <Do act={() => run(bring, "Não consegui baixar a foto. Tente de novo.", () => {})}>Baixar</Do>
            {remove ? <Do danger act={() => setDeleting(true)}>Excluir a foto</Do> : null}
          </div>
        </Sheet>
      ) : null}
      {deleting ? (
        <Question
          title="Excluir esta foto?"
          go="Excluir"
          answer={(yes) => {
            setDeleting(false);
            if (yes) erase();
          }}
        >
          Ela sai daqui e não dá para desfazer.
        </Question>
      ) : null}
      {asked ? (
        <Discard
          answer={(discard) => {
            setAsked(null);
            if (discard) asked();
          }}
        />
      ) : null}
    </dialog>
  );
}

/** One thing of the "⋯": the sheet goes, and then it is done. */
function Do({ act, danger = false, children }: { act: () => void; danger?: boolean; children: React.ReactNode }) {
  const close = useCloseSheet();
  return (
    <button
      type="button"
      onClick={() => {
        close();
        // Once the sheet is away, whose last act is to give the focus back.
        setTimeout(act, still() ? 120 : 280);
      }}
      className={`${button.secondary} ${danger ? "text-danger!" : ""}`}
    >
      {children}
    </button>
  );
}

/** To the one before or after, for a mouse. At an end it stays, and does nothing: what had the focus keeps it. */
const Side = ({ off, className, ...rest }: { name: string; icon: "left" | "right"; off: boolean; onClick: () => void; className: string }) => (
  <IconButton look="over" aria-disabled={off} {...rest} className={`absolute! top-1/2 -translate-y-1/2 aria-disabled:opacity-30 ${className}`} />
);

/** One photo, whole in the window, beside the others. */
function Slide({ photo, here, shown, x, again, fresh, original, found, known, retry }: { photo: ViewedPhoto; here: boolean; shown?: React.Ref<HTMLDivElement>; x: number; again: number; fresh: string | null; original: Acts["original"]; found: (url: string) => void; known: (size: { width: number; height: number }) => void; retry: () => void }) {
  const [link, setLink] = useState<string | null>(null);
  /** What came, or did not, and at which try. */
  const [state, setState] = useState<{ again: number; there: boolean } | null>(null);
  const failed = () => setState({ again, there: false });
  const ask = useEffectEvent(async () => (await original?.(photo.id).catch(() => null)) ?? null);
  const answered = useEffectEvent((url: string | null) => {
    if (!url) return failed();
    found(url);
    setLink(url);
  });
  useEffect(() => {
    if (!photo.old || !here) return;
    let waits = true;
    ask().then((url) => waits && answered(url));
    return () => {
      waits = false;
    };
  }, [photo.old, here, again]);
  const url = photo.old ? link : again > 0 ? fresh : photo.url;
  const now = state?.again === again ? state : null;
  const wrong = now ? !now.there : !photo.old && !url;
  const there = Boolean(now?.there);
  const size = (img: HTMLImageElement) => known({ width: img.naturalWidth, height: img.naturalHeight });

  return (
    <div aria-hidden={!here} inert={!here} className="absolute inset-0 grid place-items-center" style={{ transform: x ? `translateX(calc(${x * 100}% + ${x * GAP}px))` : undefined }}>
      <div ref={shown} className="absolute inset-0">
        {photo.thumb && !there ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo.thumb} alt="" draggable={false} onLoad={(e) => size(e.currentTarget)} className={`absolute inset-0 size-full object-contain ${wrong ? "opacity-30" : ""}`} />
        ) : null}
        {url && !wrong ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={`${url} ${again}`}
            src={url}
            alt={photo.caption ?? "Foto"}
            draggable={false}
            decoding="async"
            referrerPolicy="no-referrer"
            fetchPriority={here ? "high" : "low"}
            onLoad={(e) => {
              size(e.currentTarget);
              setState({ again, there: true });
            }}
            onError={failed}
            className="absolute inset-0 size-full object-contain"
          />
        ) : null}
      </div>
      {wrong ? (
        <div className="relative max-w-80 px-4" onPointerDown={(e) => e.stopPropagation()}>
          <Notice kind="danger" role={here ? "alert" : undefined} action={<Again onPress={retry} />}>
            Não consegui abrir essa foto.
          </Notice>
        </div>
      ) : !there && !photo.thumb ? (
        <p className="relative">{photo.old ? "Abrindo a foto original…" : "Abrindo a foto…"}</p>
      ) : null}
    </div>
  );
}
