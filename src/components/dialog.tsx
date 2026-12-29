"use client";

import { useRouter } from "next/navigation";
import { createContext, useContext, useEffectEvent, useId, useLayoutEffect, useRef, useState } from "react";
import type { Height } from "@/lib/sheet-heights";
import { button } from "./button";
import { putBack, useDrag, useInView } from "./drag";
import { type Layer, lay, lift, onItsWay } from "./over";
import { hasUnsaved } from "./unsaved";

type Ways = { close: () => void; leave: (then?: () => void) => void };
/** The ways out of what a form is in: a dialog, or a page (`LeavePage`). */
export const Out = createContext<Ways>({ close: () => {}, leave: (then) => then?.() });

/** Closes the dialog that this is in, asking nothing: after a save. Until it is closed, nothing behind it takes the focus. */
export const useCloseSheet = () => useContext(Out).close;

/** Leaves it as the person does ("Cancelar"), or does `then` in its place, which on a page there must be: what was changed and not saved is asked about first. */
export const useLeaveSheet = () => useContext(Out).leave;

/** A button that leaves the dialog, or does `then` in its place, by that same rule. */
export function LeaveButton({ then, ...rest }: Omit<React.ComponentProps<"button">, "type" | "onClick"> & { then?: () => void }) {
  const leave = useLeaveSheet();
  return <button type="button" onClick={() => leave(then)} {...rest} />;
}

/** What else goes when a link of a dialog leads to another page: the conversation that it is over. */
export const Beyond = createContext<() => void>(() => {});

/** The name of a dialog: with large text it stops growing where a long one would leave no room for what is under it. */
export const dialogTitle = "fit-title-2/7 leading-[1.2]";

/** Whether a press is on the ground around the box: that is of the dialog's own element, as the room inside its edges is. */
function outside(e: React.MouseEvent<HTMLDialogElement>) {
  if (e.target !== e.currentTarget) return false;
  const box = e.currentTarget.getBoundingClientRect();
  return e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom;
}

/** The motion with which a sheet leaves (`[data-leaving]`), and then `then`. Without motion, at once. */
export function goAway(dialog: HTMLElement, then: () => void) {
  dialog.dataset.leaving = "";
  const motions = dialog.getAnimations().map((m) => m.finished);
  void Promise.race([Promise.allSettled(motions), new Promise((done) => setTimeout(done, 400))]).then(then);
}

/** What was open went from the page before its motion was over, as the row of what was deleted does: a picture of it goes on. */
function leaveBehind(dialog: HTMLElement) {
  const ghost = dialog.cloneNode(true) as HTMLElement;
  const [kept, copies] = [dialog, ghost].map((d) => [...d.querySelectorAll<HTMLInputElement>("input, select, textarea")]);
  copies.forEach((field, i) => (field.value = field.type === "file" ? "" : kept[i].value));
  ghost.inert = true;
  ghost.removeAttribute("open");
  ghost.dataset.ghost = "";
  document.body.append(ghost);
  goAway(ghost, () => ghost.remove());
}

/** Once it is away: as it was before it was opened. */
function forget(dialog: HTMLElement) {
  delete dialog.dataset.leaving;
  putBack(dialog);
}

type Opened = {
  /** It is closed, and its motion is over. */
  closed: () => void;
  /** What has the focus after it: the control that opened it, which some browsers do not focus when it is pressed. */
  opener?: React.RefObject<HTMLElement | null>;
  /** False: it is in the page and shows nothing, so that a form around it still has its fields. */
  open?: boolean;
  /** What is chosen in it changes the address of the page, and it stays open. */
  stays?: boolean;
};

/**
 * The one dialog of the app: a sheet at the foot of a phone, a box in the middle of a computer (`[data-over]` in
 * `globals.css`). It opens as it is mounted, over an entry of its own in the browser's history. Escape, "Voltar", a press
 * outside, a drag down, a `LeaveButton` and a link in it leave it; with something changed and not saved, they ask first.
 * `field`: the focus starts on its first field, or on what is marked with `data-focus`. `turn`: it has two heights, and is
 * told which one it was dragged to.
 */
export function Dialog({ closed, opener, open = true, stays = false, field = false, turn, children, ...rest }: Omit<React.ComponentProps<"dialog">, "ref" | "open"> & Opened & { field?: boolean; turn?: (height: Height) => void }) {
  const box = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const beyond = useContext(Beyond);
  /** What is done once the person gives up what was changed. */
  const [asked, setAsked] = useState<{ then: () => void } | null>(null);
  /** It is closing because the app said so, not the browser. */
  const told = useRef(false);
  const layer = useRef<Layer | null>(null);
  /** A press that began outside, and not one dragged out of a field. */
  const began = useRef(false);

  const close = () => {
    const dialog = box.current;
    if (!dialog?.open || told.current) return;
    told.current = true;
    lift(layer.current);
    goAway(dialog, () => {
      if (!dialog.isConnected) return;
      dialog.close();
      forget(dialog);
      const from = opener?.current;
      if (!from?.isConnected) return;
      from.focus({ preventScroll: true });
      // The bar of a computer may have put it in its "⋯" while the page was a scrollbar narrower: it is back two frames later.
      if (from !== document.activeElement) requestAnimationFrame(() => requestAnimationFrame(() => document.activeElement === document.body && from.focus({ preventScroll: true })));
    });
  };
  /** Whether it left, and did not ask. */
  const leave = (then: () => void = close) => {
    if (told.current) return true;
    if (hasUnsaved(box.current)) {
      setAsked({ then });
      return false;
    }
    then();
    return true;
  };
  const left = useEffectEvent((then?: () => void) => void leave(then));
  const shut = useEffectEvent(close);

  useLayoutEffect(() => {
    const dialog = box.current;
    if (!open || !dialog) return;
    told.current = false;
    dialog.showModal();
    layer.current = { leave: (then) => left(then), shut: () => shut(), opener: () => opener?.current, stays };
    lay(layer.current);
    const first = field ? (dialog.querySelector<HTMLElement>("form [data-focus]") ?? dialog.querySelector<HTMLElement>("form :is(input:not([type=hidden]), select, textarea)")) : null;
    (first ?? dialog.querySelector<HTMLElement>("[data-close]"))?.focus();
    return () => {
      lift(layer.current);
      if (told.current && dialog.open) leaveBehind(dialog);
    };
  }, [open, field, stays, opener]);

  useInView(box, open);
  useDrag(box, { on: open, heights: Boolean(turn), turn, away: leave });

  return (
    <dialog
      ref={box}
      data-over=""
      {...rest}
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        // What the dialog is in would close too; and the browser, asked twice, would no longer wait for the answer.
        e.stopPropagation();
        e.preventDefault();
        if (!e.repeat && !e.nativeEvent.isComposing) leave();
      }}
      // "Voltar" of a phone. A field that chooses a file has a "cancel" of its own, which comes up to here.
      onCancel={(e) => {
        if (e.target !== e.currentTarget) return;
        e.preventDefault();
        leave();
      }}
      onClose={(e) => {
        if (e.target !== e.currentTarget) return;
        if (told.current || !hasUnsaved(box.current)) {
          lift(layer.current);
          return closed();
        }
        // The browser closed it by itself, which it may: it comes back, with the question.
        box.current?.showModal();
        leave();
      }}
      onPointerDown={(e) => {
        began.current = outside(e);
      }}
      // The field in use keeps the focus.
      onMouseDown={(e) => outside(e) && e.preventDefault()}
      onClick={(e) => {
        if (began.current && outside(e)) leave();
        began.current = false;
      }}
      onClickCapture={(e) => {
        const link = e.target instanceof Element ? e.target.closest("a") : null;
        if (!link || link.target === "_blank" || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        if (!hasUnsaved(box.current)) return beyond();
        e.preventDefault();
        e.stopPropagation();
        const to = link.pathname + link.search + link.hash;
        leave(() => {
          onItsWay();
          close();
          beyond();
          router.push(to);
        });
      }}
    >
      <Out.Provider value={{ close, leave }}>{children}</Out.Provider>
      {asked ? (
        <Discard
          answer={(discard) => {
            setAsked(null);
            if (discard) asked.then();
          }}
        />
      ) : null}
    </dialog>
  );
}

/** The question over a dialog, or a page, with something changed. Escape and a press outside go on editing. */
export const Discard = ({ answer }: { answer: (discard: boolean) => void }) => (
  <Question title="Descartar as alterações?" stay="Continuar editando" go="Descartar" answer={answer}>
    O que você mudou ainda não foi salvo.
  </Question>
);

/** A question before what cannot be undone: `go` does it (true); `stay`, where the focus starts, Escape and a press outside change nothing. */
export function Question({ title, stay = "Cancelar", go, answer, children }: { title: string; stay?: string; go: string; answer: (yes: boolean) => void; children: React.ReactNode }) {
  const box = useRef<HTMLDialogElement>(null);
  const id = useId();
  useLayoutEffect(() => {
    box.current?.showModal();
  }, []);
  // Closed first, so that the browser gives the focus back to the field it was in.
  const say = (yes: boolean) => {
    box.current?.close();
    answer(yes);
  };
  return (
    <dialog
      ref={box}
      role="alertdialog"
      aria-labelledby={id}
      aria-describedby={`${id}-why`}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key !== "Escape") return;
        e.preventDefault();
        if (!e.repeat) say(false);
      }}
      onCancel={(e) => {
        e.stopPropagation();
        e.preventDefault();
        say(false);
      }}
      onClose={(e) => {
        e.stopPropagation();
        answer(false);
      }}
      onMouseDown={(e) => outside(e) && e.preventDefault()}
      onClick={(e) => {
        e.stopPropagation();
        if (outside(e)) say(false);
      }}
      className="m-auto max-h-[90dvh] w-[calc(100%-min(2rem,8vw))] max-w-sm overflow-y-auto rounded-panel bg-card p-[min(1rem,5vw)] text-left text-body font-normal whitespace-normal text-ink backdrop:bg-night/50"
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 id={id} className={dialogTitle}>
            {title}
          </h2>
          <p id={`${id}-why`}>{children}</p>
        </div>
        <div className="flex flex-wrap gap-2 *:grow *:fit-body/6.5">
          <button type="button" autoFocus onClick={() => say(false)} className={button.primary}>
            {stay}
          </button>
          <button type="button" onClick={() => say(true)} className={button.secondary}>
            {go}
          </button>
        </div>
      </div>
    </dialog>
  );
}
