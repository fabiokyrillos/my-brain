"use client";

import Link from "next/link";
import { startTransition, useState } from "react";
import { type Dock, useDocked } from "./acts";
import { button } from "./button";
import { ConfirmButton } from "./confirm-button";
import { LeaveButton, useLeaveSheet } from "./dialog";
import { type Removal, formOf, idForm } from "./delete-form";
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

type Turn = { action: NoticeAction; label: string; said: string; values: Record<string, string> };

/** What a dialog edits: the fields of one form, what is only read above them, and how the thing is deleted. */
export type Edit = {
  /** The dialog's name: "Editar lançamento". */
  title: React.ReactNode;
  action: NoticeAction;
  fields: React.ReactNode;
  about?: React.ReactNode;
  /** Under the fields: what the person should know before saving. */
  note?: React.ReactNode;
  /** What the button that saves says, when it is not "Salvar". */
  save?: string;
  remove?: Removal;
  /** What else is done to the thing at once, a small button at the foot: "Pausar". `values`: what its action is told. */
  turn?: Turn;
  /** The address where a copy of the thing is made, "Duplicar". */
  copy?: string;
  /** An address may open it. */
  open?: boolean;
};

/**
 * The one way to edit something with more than one field: a control, and the dialog it opens. `look`: a row's own title
 * ("line"), a pencil ("edit"), words ("tonal") or a button. `dock`: its place in the frame, by its name. The form is
 * made when it opens, so it always starts with what is saved.
 */
export function EditDialog({ look, name, dock, children, open: first = false, title, ...edit }: Edit & { look: keyof typeof LOOKS; name?: string; dock?: Dock; children?: React.ReactNode }) {
  const { open, opener, show, closed } = useSheet(first);
  const remember = useLeave(opener);
  const say = useSay();
  useDocked(dock, { label: name ?? (typeof children === "string" ? children : ""), icon: "pencil" }, show);
  // In something open, a save closes that too, and it says so.
  const outer = useSaved();
  const saved = (done: Done) => {
    remember();
    if (outer) return outer(done);
    if (!done.removed) followSaved(opener.current);
    say(done);
  };

  return (
    <>
      <button ref={opener} type="button" aria-haspopup="dialog" aria-label={name} onClick={(e) => show(e.currentTarget)} className={`${LOOKS[look]} ${docked(dock)}`}>
        {look === "edit" ? <Icon name="pencil" /> : children}
      </button>
      {open ? <EditSheet title={title} closed={closed} opener={opener} saved={saved} {...edit} /> : null}
    </>
  );
}

/** The dialog by itself, for what is opened by something else than a control of its own: a region of a map. `saved`: in the place of saying so. */
export function EditSheet({ title, closed, opener, saved, action, fields, about, note, save, remove, turn, copy }: Omit<Edit, "open"> & { closed: () => void; opener?: React.RefObject<HTMLElement | null>; saved?: (done: Done) => void }) {
  const say = useSay();
  return (
    <Sheet title={title} closed={closed} opener={opener}>
      <Closing said={saved ?? say}>
        <NoticeForm action={action} className="flex min-h-0 flex-1 flex-col px-4 *:[[role=alert]]:mb-3 *:[[role=alert]]:shrink-0" submit={<Foot save={save} remove={remove} turn={turn} copy={copy} />}>
          <div className={`-mx-4 ${sheetBody}`}>
            {about}
            {fields}
            {note}
          </div>
        </NoticeForm>
      </Closing>
    </Sheet>
  );
}

const nothing: NoticeAction = async () => null;
/** With large text the foot keeps to two lines on a narrow phone, so that the fields have their room. */
const small = "fit-label/6";

function Foot({ save = "Salvar", remove, turn, copy }: { save?: string; remove?: Removal; turn?: Turn; copy?: string }) {
  const leave = useLeaveSheet();
  const [armed, setArmed] = useState(false);
  const [gone, run, pending] = useNoticeAction(remove?.action ?? nothing, remove?.said ?? "Excluído.", true);
  const [turned, runTurn, turning] = useNoticeAction(turn?.action ?? nothing, turn?.said ?? "Salvo.");
  const notice = gone.notice ?? turned.notice;
  return (
    <>
      {notice ? (
        <Notice kind="danger" role="alert">
          {notice}
        </Notice>
      ) : null}
      <div className="-mx-4 flex shrink-0 flex-wrap items-center gap-x-[min(1rem,4vw)] gap-y-2 border-t border-line px-4 py-3 [&_:is(a,button)]:min-h-[min(var(--spacing-control),14vw)]">
        {remove ? (
          <p role="status" className="basis-full pb-1 text-meta text-muted empty:hidden">
            {armed ? remove.also : null}
          </p>
        ) : null}
        {copy ? (
          <Link href={copy} className={`relative ${button.secondary}`}>
            <Icon name="copy" size={20} />
            Duplicar
            <LinkPending />
          </Link>
        ) : null}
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
            className={`min-w-0 flex-1 basis-[min(5.5rem,28vw)] ${small}`}
          />
        ) : null}
        <div className="ml-auto flex flex-wrap items-center justify-end gap-x-[min(1rem,4vw)]">
          <LeaveButton className={`${button.tonal} ${small}`}>Cancelar</LeaveButton>
          <SubmitButton kind="primary">{save}</SubmitButton>
        </div>
      </div>
    </>
  );
}
