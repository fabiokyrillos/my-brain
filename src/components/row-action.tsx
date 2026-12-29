"use client";

import { type RefObject, useLayoutEffect, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { OFFLINE, useSay } from "./done-line";
import { useLeave } from "./leave";
import { goingRow, rowOf } from "./motion";
import { Again, Notice } from "./notice";
import { useSaved } from "./saved";

/** `undo`: how it is taken back, when it can be. `said`: what the page says of it, when only the answer knows. */
export type Outcome = { error: string } | { undo?: () => Promise<string | null>; said?: string };

/** What went wrong with the thing of a row, at the foot of that row, with its way to try again. */
export function Wrong({ onRetry, children }: { onRetry?: () => void; children: React.ReactNode }) {
  return (
    <div data-beside className="relative z-over basis-full py-2 whitespace-normal">
      <Notice kind="danger" role="alert" action={onRetry ? <Again onPress={onRetry} /> : undefined}>
        {children}
      </Notice>
    </div>
  );
}

/** The same, put in the `row` by what is somewhere else. */
export const Beside = ({ row, ...wrong }: { row: HTMLElement } & React.ComponentProps<typeof Wrong>) => createPortal(<Wrong {...wrong} />, row);

/**
 * For a `control` that takes its own row out of a list: runs what it does, says what was done, with its way back, and lets the
 * row go; with `struck` it is seen struck for a moment first. What could not be done puts the row as it was, and is said in it
 * (`problem`), or at the foot of the page when there is no row. `inside`: the control is in the "⋯" of that row, which goes
 * once it is done, and says so; what went wrong is said there.
 */
export function useRowAction(control: RefObject<HTMLElement | null>, { id, said, run, struck = false, inside = false, starts }: { id?: string; said: string; run: () => Promise<Outcome>; struck?: boolean; inside?: boolean; starts?: () => void }) {
  const say = useSay();
  const [pending, start] = useTransition();
  const outer = useSaved();
  const [failed, setFailed] = useState<{ error: string; row: HTMLElement | null } | null>(null);
  const remember = useLeave(control);
  const going = useRef<ReturnType<typeof goingRow> | null>(null);

  // It is over, and the row is here: the thing came back, as a reminder of every day does, or it never left.
  useLayoutEffect(() => {
    if (pending) return;
    going.current?.back();
    going.current = null;
  }, [pending]);

  const press = () => {
    if (pending) return;
    remember();
    say(null);
    if (failed) control.current?.focus({ preventScroll: true });
    setFailed(null);
    const moving = (going.current = goingRow(control.current, struck));
    start(async () => {
      starts?.();
      const done = await run().catch(() => ({ error: OFFLINE }));
      if (!("error" in done)) {
        const told = { text: done.said ?? said, undo: done.undo, tick: id };
        if (inside && outer) return outer({ ...told, removed: true });
        say(told);
        await moving.close();
        return;
      }
      moving.back();
      const row = rowOf(control.current);
      if (row || inside) setFailed({ error: done.error, row });
      else say({ error: done.error, retry: press });
    });
  };
  const problem = !failed ? null : inside ? (
    <Wrong onRetry={press}>{failed.error}</Wrong>
  ) : failed.row?.isConnected ? (
    <Beside row={failed.row} onRetry={press}>
      {failed.error}
    </Beside>
  ) : null;
  return { pending, press, problem };
}
