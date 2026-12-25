"use client";

import { useRouter } from "next/navigation";
import { createContext, useContext, useId, useLayoutEffect, useRef, useState } from "react";
import { button } from "./button";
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

/** The name of a dialog: with large text it stops growing where a long one would leave no room for what is under it. */
/** The box of one photo, in the middle of the screen. */
export const photoBox = "m-auto max-h-dvh w-full max-w-md rounded-panel bg-card p-4 backdrop:bg-night/80";
export const dialogTitle = "fit-title-2/7 leading-[1.2]";

/** Whether a press is on the ground around the box: that is of the dialog's own element, as the room inside its edges is. */
function outside(e: React.MouseEvent<HTMLDialogElement>) {
  if (e.target !== e.currentTarget) return false;
  const box = e.currentTarget.getBoundingClientRect();
  return e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom;
}

/**
 * What every dialog that holds a form is made of: it opens as it is mounted, and `closed` is told when it closes. Escape, a
 * press outside, a `LeaveButton` and a link in it leave it; with something changed and not saved, they ask first.
 * `field`: the focus starts on its first field, or on what is marked with `data-focus`.
 */
export function Dialog({ closed, field = false, children, ...rest }: Omit<React.ComponentProps<"dialog">, "ref"> & { closed: () => void; field?: boolean }) {
  const box = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  /** What is done once the person gives up what was changed. */
  const [asked, setAsked] = useState<{ then: () => void } | null>(null);
  /** It is closing because the app said so, not the browser. */
  const told = useRef(false);
  /** A press that began outside, and not one dragged out of a field. */
  const began = useRef(false);

  const close = () => {
    told.current = true;
    box.current?.close();
  };
  const leave = (then: () => void = close) => (hasUnsaved(box.current) ? setAsked({ then }) : then());

  useLayoutEffect(() => {
    box.current?.showModal();
    if (!field) return;
    const first = box.current?.querySelector<HTMLElement>("form [data-focus]") ?? box.current?.querySelector<HTMLElement>("form :is(input:not([type=hidden]), select, textarea)");
    first?.focus();
  }, [field]);

  return (
    <dialog
      ref={box}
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
        if (told.current || !hasUnsaved(box.current)) return closed();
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
        if (!link || link.target === "_blank" || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !hasUnsaved(box.current)) return;
        e.preventDefault();
        e.stopPropagation();
        const to = link.pathname + link.search + link.hash;
        leave(() => {
          close();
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
