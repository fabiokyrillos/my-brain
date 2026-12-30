"use client";

import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useId, useLayoutEffect, useRef, useState, useTransition } from "react";
import { LARGEST, SLACK, TAPPED, WHOLE, type Zoom, around, closes, cssOf, cutTo, fitted, held, kindOf, passes, reach, within } from "@/lib/photo-moves";
import { download } from "@/lib/shrink";
import { button } from "./button";
import { Discard, Question, useCloseSheet } from "./dialog";
import { useInView } from "./drag";
import { inputClass } from "./fields";
import { IconButton } from "./icon-button";
import { Icon } from "./icons";
import { MOVES } from "./moves";
import { STANDARD, still } from "./play";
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

const MOVE = `transform 240ms ${STANDARD}`;
/** Out of its square, back into it, and what is over it, which goes before it. */
const [GROW, SHRINK, FADE] = [300, 240, 160];
/** How long the copy that grows is waited for, in ms. */
const LATE = 300;
const UNMOVED = "translate(0px, 0px) scale(1)";
/** Between two photos that stand side by side. */
const GAP = 16;
/** Two taps closer than this, in ms and px, are one double tap. */
const TWICE = { ms: 300, px: 32 };

/** Where a photo is on the page: `data-shows`, on the button that opens it, says which one it is, and its picture is in the button or under it. */
function squareOf(id: string, opener?: HTMLElement | null) {
  const all = [...document.querySelectorAll<HTMLElement>(`[data-shows="${CSS.escape(id)}"]`)].filter((e) => e.getClientRects().length > 0);
  for (const at of all.sort((a, b) => Number(b === opener) - Number(a === opener))) {
    const img = [...((at.querySelector("img") ? at : at.parentElement)?.querySelectorAll("img") ?? [])].findLast((i) => i.complete && i.naturalWidth > 0 && !i.closest("dialog[data-whole]"));
    const box = img?.closest<HTMLElement>("[data-grows], [data-photo]") ?? img?.parentElement;
    if (img && box) return { img, box, round: Math.max(...[box, at].map((e) => parseFloat(getComputedStyle(e).borderTopLeftRadius) || 0)) };
  }
  return null;
}
/** Whether at least half of it is in sight, and not under a bar of the page. */
function isInSight(el: HTMLElement) {
  const r = el.getBoundingClientRect();
  const shared = (b: { left: number; right: number; top: number; bottom: number }) => Math.max(0, Math.min(r.right, b.right) - Math.max(r.left, b.left)) * Math.max(0, Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top));
  const bars = [...document.querySelectorAll("[data-top], [data-tabs], [data-desk], [data-bar] > *")].reduce((sum, bar) => sum + shared(bar.getBoundingClientRect()), 0);
  return shared({ left: 0, top: 0, right: innerWidth, bottom: innerHeight }) - bars >= (r.width * r.height) / 2;
}

const round = "bg-night/75 text-on-night";

/**
 * The one way that the app shows a photo large: over everything, whole, on near-black, in a phone and in a computer. By
 * the finger, to the side for the next and the one before, down to close, two fingers or a double tap to make it larger;
 * by the keyboard, the arrows, Home, End and Escape. Only the photos beside the one on the screen are read ahead, and
 * nothing of a photo is in the address. It grows out of the square of the page that shows it (`data-shows`), and goes back
 * into that of the photo that is then on the screen, when it is in sight; else it fades. `photos`: as the page has them, in their order; `first`: the one that was pressed,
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
  /** What the photo grows in, inside of what the fingers move: neither waits for the other. */
  const grown = useRef<HTMLDivElement>(null);
  const opening = useRef<Animation[]>([]);
  /** The picture of the page that is out of sight, as it is here. */
  const hole = useRef<HTMLElement | null>(null);
  /** It is over the page, whose square of the photo on the screen is then left empty. */
  const over = useRef(false);
  /** The copy that the page shows of the first one, which is loaded. */
  const [seen] = useState(() => squareOf(first)?.img.src ?? null);
  const words = useId();

  const [editing, setEditing] = useState(false);
  const [typed, setTyped] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [asked, setAsked] = useState<(() => void) | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState(false);
  const menu = useSheet();

  const zoom = useRef<Zoom>(WHOLE);
  const sizes = useRef(new Map<string, { width: number; height: number }>());
  const room = () => stage.current!.getBoundingClientRect();
  const whole = () => fitted(sizes.current.get(photo.id) ?? { width: 0, height: 0 }, room());
  /** Where the whole photo stands, and the room that is left around it. */
  const framed = () => {
    const [r, size] = [room(), whole()];
    const margin = { across: (r.width - size.width) / 2, down: (r.height - size.height) / 2 };
    return { margin, at: { x: r.x + margin.across, y: r.y + margin.down, ...size }, clipPath: `inset(${margin.down}px ${margin.across}px round 0px)` };
  };

  // Out of its square, and back.

  const dig = (to: HTMLElement | null) => {
    hole.current?.style.removeProperty("visibility");
    hole.current = to;
    to?.style.setProperty("visibility", "hidden");
  };
  /** What lies around the photo: the ground, and what is over it. */
  const about = () => [...(box.current?.querySelectorAll<HTMLElement>("[data-about]") ?? [])];
  /** From how it is seen now to `to`, which it then keeps: nothing is seen of before between the end of the motion and the end of the viewer. */
  const leaveTo = (el: HTMLElement, to: { opacity?: string; transform?: string; clipPath?: string }, duration: number) => {
    const now = getComputedStyle(el);
    const frames = Object.fromEntries(Object.entries(to).map(([k, v]) => [k, [now[k as "opacity"], v]]));
    Object.assign(el.style, to);
    return el.animate(frames, { duration, easing: "opacity" in to ? "linear" : STANDARD });
  };
  /** `fades`: what it was opened for is done, and it goes nowhere. */
  const close = (fades = false) => {
    const dialog = box.current;
    if (!dialog?.open || told.current) return;
    told.current = true;
    lift(layer.current);
    const moves = MOVES && !still() && !fades && photo && grown.current && strip.current && shown.current;
    const to = moves ? squareOf(photo.id, opener?.current) : null;
    const is = moves ? [...grown.current!.querySelectorAll("img")].some((i) => i.complete && i.naturalWidth > 0 && getComputedStyle(i).opacity === "1") : false;
    let last: Animation;
    if (to && is && isInSight(to.box)) {
      // Where the fingers left it, or what they set going has brought it to.
      const at = [strip.current!, shown.current!].map((el) => {
        const m = new DOMMatrix(getComputedStyle(el).transform);
        Object.assign(el.style, { transition: "none", transform: m.toString() });
        return { s: m.a, x: m.e, y: m.f };
      });
      const { margin, at: place, clipPath } = framed();
      const el = grown.current!;
      if (getComputedStyle(el).clipPath === "none") Object.assign(el.style, { transform: UNMOVED, clipPath });
      const cut = cutTo(to.box.getBoundingClientRect(), place, to.round);
      last = leaveTo(el, cssOf(cut, margin, { s: at[1].s, x: at[0].x + at[1].x, y: at[0].y + at[1].y }), SHRINK);
      for (const e of about()) leaveTo(e, { opacity: "0" }, e.dataset.about !== "ground" ? FADE / 2 : SHRINK);
      for (const e of strip.current!.children) if (!e.contains(el)) leaveTo(e as HTMLElement, { opacity: "0" }, FADE / 2);
      dig(to.box);
      for (const a of opening.current) a.cancel();
    } else {
      // One that still grows goes on as it goes away.
      dig(null);
      if (moves) leaveTo(stage.current!, { transform: "translateY(24px)" }, FADE);
      last = leaveTo(dialog, { opacity: "0" }, still() ? 80 : FADE);
    }
    const end = () => {
      dig(null);
      if (dialog.isConnected) dialog.close();
    };
    last.finished.then(end, end);
  };
  /** Does it, after the question when a caption was typed and not saved. */
  const leave = (then: () => void) => (hasUnsaved(box.current) ? setAsked(() => then) : then());
  const left = useEffectEvent((then?: () => void) => leave(then ?? close));
  const shut = useEffectEvent(close);
  const empties = useEffectEvent(() => {
    if (over.current && !told.current) dig(squareOf(photo.id, opener?.current)?.box ?? null);
  });
  const open = useEffectEvent(() => {
    const [dialog, el] = [box.current!, grown.current];
    const from = MOVES && !still() ? squareOf(first, opener?.current) : null;
    const copy = from && seen ? el?.querySelector("img") : null;
    const free = () => {
      for (const a of opening.current) a.cancel();
      dig(null);
    };
    const fades = () => {
      for (const a of opening.current) a.cancel();
      const fade = dialog.animate({ opacity: [0, 1] }, { duration: still() ? 80 : FADE });
      opening.current = [fade];
      const there = () => {
        over.current = MOVES && !still();
        empties();
      };
      fade.finished.then(there, () => {});
      return free;
    };
    if (!from || !el || !copy) return fades();
    sizes.current.set(first, { width: from.img.naturalWidth, height: from.img.naturalHeight });
    const { margin, at: place, clipPath } = framed();
    const cut = cssOf(cutTo(from.box.getBoundingClientRect(), place, from.round), margin);
    opening.current = [
      el.animate({ transform: [cut.transform, UNMOVED], clipPath: [cut.clipPath, clipPath] }, { duration: GROW, easing: STANDARD }),
      // To what each is by then, which a finger may be changing.
      ...about().map((e) => e.animate(e.dataset.about !== "ground" ? [{ opacity: 0, offset: 0 }, { opacity: 0, offset: 0.6 }] : [{ opacity: 0, offset: 0 }], GROW)),
    ];
    for (const a of opening.current) a.pause();
    // It stands over its square until it can be drawn, and only then is the square left empty; one that cannot be is not waited for.
    const begin = (drawn: boolean) => {
      if (told.current || !dialog.isConnected) return;
      if (!drawn) return void fades();
      for (const a of opening.current) if (a.playState === "paused") a.startTime = document.timeline.currentTime;
      over.current = true;
      empties();
    };
    const late = new Promise<boolean>((done) => setTimeout(() => done(false), LATE));
    void Promise.race([copy.decode().then(() => true, () => false), late]).then(begin);
    return free;
  });
  useLayoutEffect(() => {
    told.current = false;
    box.current?.showModal();
    box.current?.querySelector<HTMLElement>("[data-close]")?.focus();
    const stop = open();
    layer.current = { leave: (then) => left(then), shut: () => shut(), opener: () => opener?.current };
    lay(layer.current);
    return () => {
      stop();
      lift(layer.current);
    };
  }, [opener]);
  useInView(box, true);

  // Where the photo is.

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
    if (told.current) return;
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
  useEffect(() => empties(), [id]);
  useEffect(() => {
    const turned = () => {
      if (told.current) return;
      for (const a of opening.current) a.finish();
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
    if (editing || told.current || e.button > 0 || fingers.current.size > 1) return;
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
    if (!m || told.current || !fingers.current.has(e.pointerId)) return;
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
      else close(true);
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
      className="m-0 h-dvh max-h-none w-full max-w-none overflow-hidden bg-transparent text-on-night backdrop:bg-transparent"
    >
      <div aria-hidden data-about="ground" className="absolute inset-0 bg-dark opacity-[calc(1-var(--gone,0))]" />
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
                grown={i === at ? grown : undefined}
                small={(photos[i].id === first && seen) || photos[i].thumb}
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

      <div data-about className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between gap-2 px-3 pt-[calc(var(--safe-top)+0.5rem)] opacity-[calc(1-var(--gone,0)*3)] *:pointer-events-auto">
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

      <div data-about className="pointer-events-none absolute inset-x-0 bottom-[calc(100%-var(--view-top,0px)-var(--view-height,100%))] max-h-[60%] overflow-y-auto over-photo px-4 pt-10 pb-[calc(var(--safe-bottom)+1rem)] opacity-[calc(1-var(--gone,0)*3)] [--under:var(--color-dark)] [&_:is(a,button,input)]:pointer-events-auto">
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
            {cover ? <Do act={() => run(() => cover(photo.id), "Fiquei sem resposta. Confira a conexão e veja se a capa mudou.", () => close(true))}>Usar como capa</Do> : null}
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
  <IconButton data-about="" look="over" aria-disabled={off} {...rest} className={`absolute! top-1/2 -translate-y-1/2 aria-disabled:opacity-30 ${className}`} />
);

/** One photo, whole in the window, beside the others. `small`: its small copy, or the one that the page shows. */
function Slide({ photo, here, shown, grown, small, x, again, fresh, original, found, known, retry }: { photo: ViewedPhoto; here: boolean; shown?: React.Ref<HTMLDivElement>; grown?: React.Ref<HTMLDivElement>; small: string | null; x: number; again: number; fresh: string | null; original: Acts["original"]; found: (url: string) => void; known: (size: { width: number; height: number }) => void; retry: () => void }) {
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
        <div ref={grown} className="absolute inset-0">
          {small && !there ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={small} alt="" draggable={false} decoding="sync" onLoad={(e) => size(e.currentTarget)} className={`absolute inset-0 size-full object-contain ${wrong ? "opacity-30" : ""}`} />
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
                const img = e.currentTarget;
                // Only once it can be drawn does it take the place of the small one.
                const comes = () => {
                  size(img);
                  setState({ again, there: true });
                };
                img.decode().then(comes, comes);
              }}
              onError={failed}
              className="absolute inset-0 size-full object-contain"
            />
          ) : null}
        </div>
      </div>
      {wrong ? (
        <div className="relative max-w-80 px-4" onPointerDown={(e) => e.stopPropagation()}>
          <Notice kind="danger" role={here ? "alert" : undefined} action={<Again onPress={retry} />}>
            Não consegui abrir essa foto.
          </Notice>
        </div>
      ) : !there && !small ? (
        <p className="relative">{photo.old ? "Abrindo a foto original…" : "Abrindo a foto…"}</p>
      ) : null}
    </div>
  );
}
