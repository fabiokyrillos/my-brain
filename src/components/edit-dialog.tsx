"use client";

import Link from "next/link";
import { startTransition, useState } from "react";
import { type Dock, useDocked } from "./acts";
import { button } from "./button";
import { ConfirmButton } from "./confirm-button";
import { LeaveButton, useLeaveSheet } from "./dialog";
import { type Removal, formOf, idForm, sending } from "./delete-form";
import { type Done, useSay } from "./done-line";
import { Icon } from "./icons";
import { useLeave } from "./leave";
import { LinkPending } from "./link-pending";
import { followSaved } from "./motion";
import { Notice } from "./notice";
import { NoticeForm, type NoticeAction, useNoticeAction } from "./notice-form";
import { useSaved } from "./saved";
import { Closing, LOOKS, Sheet, docked, sheetBody, useSheet } from "./sheet";
import { SubmitButton, WorkButton } from "./submit-button";

/** `values`: what its action is told; `back`: what it is told to do the opposite. */
type Turn = { action: NoticeAction; label: string; said: string; values: Record<string, string>; back: Record<string, string> };

/** What a dialog edits: the fields of one form, what is only read above them, and how the thing is deleted. */
export type Edit = {
  /** The dialog's name: "Editar lançamento". */
  title: React.ReactNode;
  action: NoticeAction;
  fields: React.ReactNode;
  /** Above the fields: what is only read of the thing, or a form of its own (`form`, of each of its fields). */
  about?: React.ReactNode;
  /** Under the fields: what the person should know before saving. */
  note?: React.ReactNode;
  /** After it: what else there is of the thing, each a small button. */
  links?: React.ReactNode;
  /** What the button that saves says, when it is not "Salvar". */
  save?: string;
  remove?: Removal;
  /** What else is done to the thing at once, a small button at the foot: "Pausar". */
  turn?: Turn;
  /** The address where a copy of the thing is made, "Duplicar". */
  copy?: string;
  /** An address may open it. */
  open?: boolean;
  /** What the form sends when nothing in it was changed: a save is undone by sending it again. */
  before?: Record<string, string>;
};

/** What is said of a save of it, with its way back: what was there before is sent by the same action, with what was saved when that is known (`now`). */
export const withUndo = ({ action, before }: Pick<Edit, "action" | "before">, done: Done): Done => (done.removed || done.undo || !before ? done : { ...done, undo: sending(action, before, done.now) });

/** What the control of a line has of its own, in a list that opens its lines beside it; `data-opens`: it is not the first button of its line. */
type Own = Pick<React.ComponentProps<"button">, "tabIndex" | "aria-current" | "aria-haspopup"> & { "data-opens"?: "" };

/**
 * The one way to edit something with more than one field: a control, and the dialog it opens. `look`: a row's own title
 * ("line"), a pencil ("edit"), words ("tonal") or a button. `dock`: its place in the frame, by its name. The form is
 * made when it opens, so it always starts with what is saved. `own`: what the control has of its own, in a list with one
 * stop of the keyboard; `instead`: tried first, and when it answers true there is no dialog.
 */
export function EditDialog({ look, name, dock, children, open: first = false, title, own, instead, ...edit }: Edit & { look: keyof typeof LOOKS; name?: string; dock?: Dock; own?: Own; instead?: () => boolean; children?: React.ReactNode }) {
  const { opener, show, dialog } = useEdit({ title, ...edit }, first);
  useDocked(dock, { label: name ?? (typeof children === "string" ? children : ""), icon: "pencil" }, show);
  return (
    <>
      <button ref={opener} type="button" aria-haspopup="dialog" aria-label={name} onClick={(e) => instead?.() || show(e.currentTarget)} className={`${LOOKS[look]} ${docked(dock)}`} {...own}>
        {look === "edit" ? <Icon name="pencil" /> : children}
      </button>
      {dialog}
    </>
  );
}

/** What `EditDialog` is made of, for a control that opens something else too: the control (`opener`), what opens the dialog, and the dialog, null while it is closed. */
export function useEdit({ title, ...edit }: Edit, first = false) {
  const { open, opener, show, closed } = useSheet(first);
  const remember = useLeave(opener);
  const say = useSay();
  // In something open, a save closes that too, and it says so.
  const outer = useSaved();
  const saved = (what: Done) => {
    const done = withUndo(edit, what);
    remember();
    if (outer) return outer(done);
    if (!done.removed) followSaved(opener.current);
    say(done);
  };
  return { opener, show, dialog: open ? <EditSheet title={title} closed={closed} opener={opener} saved={saved} {...edit} /> : null };
}

/** The dialog by itself, for what is opened by something else than a control of its own: a region of a map. `saved`: in the place of saying so. */
export function EditSheet({ title, closed, opener, saved, action, fields, about, note, links, save, remove, turn, copy }: Omit<Edit, "open" | "before"> & { closed: () => void; opener?: React.RefObject<HTMLElement | null>; saved?: (done: Done) => void }) {
  const say = useSay();
  return (
    <Sheet title={title} closed={closed} opener={opener}>
      <Closing said={saved ?? say}>
        <NoticeForm action={action} className="flex min-h-0 flex-1 flex-col px-4 *:[[role=alert]]:mb-3 *:[[role=alert]]:shrink-0" submit={<EditFoot save={save} remove={remove} turn={turn} copy={copy} />}>
          <div className={`-mx-4 ${sheetBody}`}>
            {about}
            {fields}
            {note}
            {links}
          </div>
        </NoticeForm>
      </Closing>
    </Sheet>
  );
}

const nothing: NoticeAction = async () => null;
/** With large text the foot keeps to two lines on a narrow phone, so that the fields have their room. */
const small = "fit-label/6";

/** What can be done to the thing, and the two ways out. `pane`: beside a list, what is done to it stands under its fields, with its `links`, and only the ways out are at the foot. */
export function EditFoot({ save = "Salvar", remove, turn, copy, links, pane = false }: Pick<Edit, "save" | "remove" | "turn" | "copy" | "links"> & { pane?: boolean }) {
  const leave = useLeaveSheet();
  const [armed, setArmed] = useState(false);
  const [gone, run, pending] = useNoticeAction(remove?.action ?? nothing, remove?.said ?? "Excluído.", { removed: true });
  const [turned, runTurn, turning] = useNoticeAction(turn?.action ?? nothing, turn?.said ?? "Salvo.", { undo: turn && sending(turn.action, turn.back) });
  const notice = gone.notice ?? turned.notice;
  const also = remove ? (
    <p role="status" className={`basis-full text-meta text-muted empty:hidden ${pane ? "" : "pb-1"}`}>
      {armed ? remove.also : null}
    </p>
  ) : null;
  const done = (
    <>
      {copy ? (
        <Link href={copy} className={`relative ${pane ? button.tonal : button.secondary}`}>
          <Icon name="copy" size={pane ? 18 : 20} />
          Duplicar
          <LinkPending />
        </Link>
      ) : null}
      {pane ? links : null}
      {turn ? (
        <WorkButton kind="tonal" pending={turning} onClick={() => leave(() => startTransition(() => runTurn(formOf(turn.values))))} className={small}>
          {turn.label}
        </WorkButton>
      ) : null}
      {remove ? (
        <ConfirmButton
          label={remove.label}
          confirmLabel={remove.confirmLabel}
          pending={pending}
          onArm={setArmed}
          onConfirm={() => startTransition(() => run(idForm(remove.id)))}
          className={pane ? "" : `min-w-0 flex-1 basis-[min(5.5rem,28vw)] ${small}`}
        />
      ) : null}
    </>
  );
  const out = (
    <>
      <LeaveButton className={`${button.tonal} ${small}`}>Cancelar</LeaveButton>
      <SubmitButton kind="primary">{save}</SubmitButton>
    </>
  );
  const problem = notice ? (
    <Notice kind="danger" role="alert">
      {notice}
    </Notice>
  ) : null;

  if (pane) {
    return (
      <>
        {problem}
        {copy || links || turn || remove ? (
          <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-line py-3">
            {also}
            {done}
          </div>
        ) : null}
        <div className="-mx-4 mt-auto flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-line px-4 py-3">{out}</div>
      </>
    );
  }
  return (
    <>
      {problem}
      <div className="-mx-4 flex shrink-0 flex-wrap items-center gap-x-[min(1rem,4vw)] gap-y-2 border-t border-line px-4 py-3 [&_:is(a,button)]:min-h-[min(var(--spacing-control),14vw)]">
        {also}
        {done}
        <div className="ml-auto flex flex-wrap items-center justify-end gap-x-[min(1rem,4vw)]">{out}</div>
      </div>
    </>
  );
}
