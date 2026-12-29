"use client";

import { unstable_rethrow, useRouter } from "next/navigation";
import { onItsWay } from "./over";
import { Fragment, useActionState, useLayoutEffect, useRef } from "react";
import { ActionStrip } from "./action-strip";
import { type Done, OFFLINE, sayOn } from "./done-line";
import { Notice } from "./notice";
import { useProblems } from "./problems";
import { useSaved } from "./saved";
import { sheetBody, sheetFoot, sheetForm, useWholeSheet } from "./sheet";
import { settle } from "./unsaved";

/**
 * What an action answers: nothing, a line for the person, or an object that may carry one as `error`, or, as `done`, what
 * the page says after the save, in the place of `said`, with its way back; as `now`, what was saved, which that way back
 * sends too (`sending`), and as `go` the page that opens then, which says it. With `stays` it was saved and the work goes on: the form stays open, as it was typed.
 */
type Answer = string | null | object;

export type NoticeAction = (previous: string | null, formData: FormData) => Promise<Answer>;

/**
 * Runs such an action. A line means that nothing was saved: it is kept in `notice`, with what was sent in `typed`. After a
 * save, what the control was opened in closes and the page says `said`, with what `more` there is of it: that it deleted the
 * thing (`removed`), or what does the opposite (`undo`).
 */
export function useNoticeAction(action: NoticeAction, said: string, more: Pick<Done, "removed" | "undo"> = {}) {
  const saved = useSaved();
  const router = useRouter();
  return useActionState(
    async (previous: { notice: string | null; typed: FormData | null; saves: number }, typed: FormData) => {
      const answer = await action(previous.notice, typed).catch((error: unknown) => {
        try {
          unstable_rethrow(error);
        } catch (elsewhere) {
          onItsWay();
          saved?.({ text: said }); // it was saved, and the action leads to another page
          throw elsewhere;
        }
        return OFFLINE;
      });
      if (answer && typeof answer === "object" && "stays" in answer) return { notice: null, typed, saves: previous.saves };
      const notice = typeof answer === "string" ? answer : answer && "error" in answer ? String(answer.error) : null;
      if (!notice) {
        const told = answer && typeof answer === "object" ? (answer as { done?: Done; now?: object; go?: string }) : {};
        const done = told.done ?? { text: said, ...more, ...(told.now ? { now: told.now } : {}) };
        if (told.go) onItsWay();
        saved?.(done);
        if (told.go) {
          sayOn(told.go, done);
          router.push(told.go);
        }
      }
      return { notice, typed: notice ? typed : null, saves: notice ? previous.saves : previous.saves + 1 };
    },
    { notice: null, typed: null, saves: 0 },
  );
}

/** Puts back in a form what was sent from it. */
function typeAgain(form: HTMLFormElement, typed: FormData) {
  const seen: Record<string, number> = {};
  for (const field of form.elements) {
    if (!(field instanceof HTMLInputElement || field instanceof HTMLSelectElement || field instanceof HTMLTextAreaElement)) continue;
    if (field.type === "checkbox" || field.type === "radio") {
      (field as HTMLInputElement).checked = typed.getAll(field.name).includes(field.value);
      continue;
    }
    const value = typed.getAll(field.name)[(seen[field.name] = (seen[field.name] ?? -1) + 1)];
    if (typeof value === "string") field.value = value;
  }
}

/**
 * A form whose server action may answer with one line for the person ("já está na lista"), shown above `submit`, the
 * form's button. A line means that nothing was saved: what was typed stays (React empties a form after its action).
 * After a save the fields are mounted again with the saved values, and what the form was opened in closes. What is about
 * one field is said at it too, and what a field asks for (`required`, a limit) is checked here, not by the browser's bubbles.
 */
export function NoticeForm({
  action,
  className,
  submit,
  said = "Salvo.",
  strip,
  children,
}: {
  action: NoticeAction;
  className?: string;
  submit?: React.ReactNode;
  /** What the page says after a save, when the form was opened in something. */
  said?: string;
  /** The form is the page, or the pane beside a list: its button is in the action strip, and the line that may come stands there with it, in sight. */
  strip?: "page" | "pane";
  children: React.ReactNode;
}) {
  const form = useRef<HTMLFormElement>(null);
  const problems = useProblems();
  const [state, run] = useNoticeAction(async (previous, typed) => {
    const answer = await action(previous, typed).catch((error: unknown) => {
      // No answer came: the line about it takes the place of what was found here.
      problems.answered(null, form.current);
      throw error;
    });
    problems.answered(typeof answer === "string" ? answer : answer && "error" in answer ? String(answer.error) : null, form.current);
    return answer;
  }, said);
  const notice = problems.saying(state.notice);
  /** Alone in a sheet, its fields scroll and its button is the foot. */
  const whole = useWholeSheet();
  /** The person has been in it since it was opened or last saved. */
  const touched = useRef(false);
  const touch = () => {
    touched.current = true;
  };

  useLayoutEffect(() => {
    if (state.typed && form.current) typeAgain(form.current, state.typed);
  }, [state]);

  // What it says while nobody has been in it is what is saved, also when that comes again with other values.
  useLayoutEffect(() => {
    if (!state.notice) touched.current = false;
  }, [state]);
  useLayoutEffect(() => {
    if (form.current && !touched.current) settle(form.current);
  });

  const foot = (
    <>
      {notice ? (
        <Notice id={problems.notice} kind="danger" role="alert">
          {notice}
        </Notice>
      ) : null}
      {submit}
    </>
  );

  return (
    <form ref={form} action={run} noValidate onSubmit={problems.check} onInputCapture={touch} onPointerDownCapture={touch} onKeyDownCapture={touch} className={className ?? (whole ? sheetForm : "flex flex-col gap-3")}>
      <Fragment key={state.saves}>{whole ? <div className={sheetBody}>{children}</div> : children}</Fragment>
      {strip ? <ActionStrip of={strip}>{foot}</ActionStrip> : whole ? <div className={sheetFoot}>{foot}</div> : foot}
      {problems.said}
    </form>
  );
}
