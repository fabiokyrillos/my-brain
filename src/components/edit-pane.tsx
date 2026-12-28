"use client";

import { useEffect, useEffectEvent, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal, flushSync, useFormStatus } from "react-dom";
import { Discard, Out, dialogTitle } from "./dialog";
import type { Done } from "./done-line";
import { type Edit, EditFoot } from "./edit-dialog";
import { iconButton } from "./icon-button";
import { Icon } from "./icons";
import { useWaysOut } from "./leave";
import { NoticeForm } from "./notice-form";
import { InPane, holdPane } from "./pane";
import { Saved } from "./saved";
import { hasUnsaved } from "./unsaved";

type Asked = { then: () => void; kept?: () => void; from: Element | null };

/** Tells whether the form it is in is being saved. */
function Saving({ tell }: { tell: (saving: boolean) => void }) {
  const { pending } = useFormStatus();
  const say = useEffectEvent(tell);
  useEffect(() => say(pending), [pending]);
  return null;
}

/**
 * What a row of a list opens beside it on a wide computer, in the place of the conversation (`[data-pane]` in
 * `globals.css`): the same `Edit` as its dialog, but nothing is dimmed, the list goes on answering, and a save leaves it
 * open. `of`: which row it is, so that another one starts a form of its own. `previous` and `next`: to the rows beside it,
 * by the `names` that the list gives them; null at an end. What was changed and not saved is asked about before anything takes its place (`pane.ts`).
 */
export function EditPane({ of, edit, names, previous, next, closed, saved }: {
  of: string;
  edit: Edit;
  names: { previous: string; next: string };
  previous: (() => void) | null;
  next: (() => void) | null;
  /** `back`: the person closed it, and the focus goes back to the row. */
  closed: (back: boolean) => void;
  saved: (done: Done) => void;
}) {
  const box = useRef<HTMLElement>(null);
  const id = useId();
  const [asked, setAsked] = useState<Asked | null>(null);
  /** The person gave up what was changed in this row: what comes now is not asked about again. */
  const given = useRef<string | null>(null);
  const saving = useRef(false);
  /** Asked for while a save was on its way: it waits for the answer. */
  const waiting = useRef<Omit<Asked, "from"> | null>(null);
  /** The field that sent the form, by its name: a save mounts the fields again. */
  const used = useRef<string | null>(null);

  const unsaved = () => given.current !== of && hasUnsaved(box.current);
  const ask = (then: () => void, kept?: () => void) => {
    if (saving.current) waiting.current = { then, kept };
    else if (unsaved()) setAsked({ then, kept, from: document.activeElement });
    else then();
  };
  const leave = (then?: () => void) => ask(then ?? (() => closed(true)));

  const asks = useEffectEvent(ask);
  const shut = useEffectEvent(() => flushSync(() => closed(false)));
  useLayoutEffect(() => holdPane({ ask: (then, kept) => asks(then, kept), close: () => shut() }), []);

  useWaysOut(
    true,
    unsaved,
    (then) => {
      if (!saving.current && !unsaved()) return false;
      // The link goes first: it may be one of the pane.
      ask(() => {
        then();
        if (given.current === of) closed(false);
      });
      return true;
    },
  );

  // Another row starts at its first field.
  useLayoutEffect(() => {
    given.current = null;
    box.current?.querySelector<HTMLElement>("form :is(input:not([type=hidden]), select, textarea)")?.focus({ preventScroll: true });
  }, [of]);

  /** Escape on the page; a field of it has one of its own. */
  const escape = useEffectEvent((e: KeyboardEvent) => {
    if (e.key !== "Escape" || e.repeat || e.isComposing || e.defaultPrevented || document.querySelector("dialog:modal")) return;
    if (e.target instanceof Element && e.target.matches("input, select, textarea")) return;
    e.preventDefault();
    leave();
  });
  useEffect(() => {
    const press = (e: KeyboardEvent) => escape(e);
    addEventListener("keydown", press);
    return () => removeEventListener("keydown", press);
  }, []);

  const answered = (now: boolean) => {
    const was = saving.current;
    saving.current = now;
    if (now || !was) return;
    if (document.activeElement === document.body && used.current) box.current?.querySelector<HTMLElement>(`form [name="${used.current}"]`)?.focus({ preventScroll: true });
    const then = waiting.current;
    waiting.current = null;
    if (then) ask(then.then, then.kept);
  };

  const step = (go: (() => void) | null, name: string, turn = "") => (
    <button type="button" aria-label={name} title={name} aria-disabled={!go} onClick={() => go && ask(go)} className={`${iconButton.alone} aria-disabled:cursor-default`}>
      <Icon name="up" size={18} className={turn} />
    </button>
  );

  return createPortal(
    <section
      ref={box}
      data-pane=""
      aria-labelledby={id}
      onSubmitCapture={() => {
        used.current = document.activeElement?.getAttribute("name") ?? null;
      }}
      onInputCapture={() => {
        given.current = null;
      }}
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        // What holds the list has an Escape of its own.
        e.stopPropagation();
        e.preventDefault();
        if (!e.repeat && !e.nativeEvent.isComposing) leave();
      }}
      className="flex flex-col border-line bg-card text-body text-ink"
    >
      <div className="flex shrink-0 items-center gap-1.5 py-3 pr-2 pl-4">
        <h2 id={id} className={`mr-auto min-w-0 ${dialogTitle}`}>
          {edit.title}
        </h2>
        {step(previous, names.previous)}
        {step(next, names.next, "rotate-180")}
        <button type="button" aria-label="Fechar" aria-keyshortcuts="Escape" title="Fechar (Esc)" onClick={() => leave()} className={iconButton.bare}>
          <Icon name="close" />
        </button>
      </div>
      <Out.Provider value={{ close: () => closed(false), leave }}>
        <Saved.Provider value={saved}>
          <InPane.Provider value>
            <NoticeForm
              key={of}
              action={edit.action}
              className="flex min-h-0 flex-1 flex-col px-4 *:[[role=alert]]:mb-3 *:[[role=alert]]:shrink-0"
              submit={
                <>
                  <Saving tell={answered} />
                  <EditFoot pane save={edit.save} remove={edit.remove} turn={edit.turn} copy={edit.copy} links={edit.links} />
                </>
              }
            >
              <div className="-mx-4 flex min-h-0 flex-col gap-3 overflow-y-auto overscroll-contain px-4 pt-1 pb-4">
                {edit.about}
                <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,8.5rem),1fr))] items-start gap-3 [&>div:first-of-type]:col-span-full [&>div:not([data-field])]:col-span-full">{edit.fields}</div>
                {edit.note}
              </div>
            </NoticeForm>
          </InPane.Provider>
        </Saved.Provider>
      </Out.Provider>
      {asked ? (
        <Discard
          answer={(discard) => {
            setAsked(null);
            if (!discard) return asked.kept?.();
            given.current = of;
            // What is done to the row at once leaves it here, with what is saved.
            box.current?.querySelector("form")?.reset();
            asked.then();
            // What was pressed, when it is not of what has just gone.
            if (document.activeElement === document.body && asked.from instanceof HTMLElement && asked.from.isConnected) asked.from.focus({ preventScroll: true });
          }}
        />
      ) : null}
    </section>,
    document.body,
  );
}
