"use client";

import Link from "next/link";
import { startTransition, useRef, useState } from "react";
import { button } from "./button";
import { ConfirmButton } from "./confirm-button";
import { LeaveButton, useCloseSheet, useLeaveSheet } from "./dialog";
import { type Removal, formOf, idForm } from "./delete-form";
import { Saved, useSaved } from "./disclosure";
import { type Done, useSay } from "./done-line";
import { Icon } from "./icons";
import { useLeave } from "./leave";
import { LinkPending } from "./link-pending";
import { Notice } from "./notice";
import { NoticeForm, type NoticeAction, useNoticeAction } from "./notice-form";
import { Sheet } from "./sheet";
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
  /** What else is done to the thing at once, a text button at the foot: "Pausar". `values`: what its action is told. */
  turn?: Turn;
  /** The address where a copy of the thing is made, "Duplicar". */
  copy?: string;
  /** An address may open it. */
  open?: boolean;
};

const round = "relative z-1 grid size-11 shrink-0 cursor-pointer place-items-center rounded-full";
const LOOKS = {
  /** The whole row, which is `relative`, answers to the press. */
  line: "cursor-pointer text-left after:absolute after:inset-0",
  edit: round,
  link: `${button.text} cursor-pointer`,
  button: `${button.secondary} cursor-pointer`,
};

/**
 * The one way to edit something with more than one field: a control, and the dialog it opens. `look`: a row's own title
 * ("line"), a pencil ("edit"), words ("link") or a button. The form is made when it opens, so it always starts with what is saved.
 */
export function EditDialog({ look, name, children, open: first = false, title, ...edit }: Edit & { look: keyof typeof LOOKS; name?: string; children?: React.ReactNode }) {
  const [open, setOpen] = useState(first);
  const trigger = useRef<HTMLButtonElement>(null);
  const remember = useLeave(trigger);
  const say = useSay();
  const outer = useSaved();

  const closed = () => {
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  };
  const saved = (done: Done) => {
    remember();
    closed();
    if (outer) outer(done);
    else say(done);
  };

  return (
    <>
      <button ref={trigger} type="button" aria-haspopup="dialog" aria-label={name} onClick={() => setOpen(true)} className={LOOKS[look]}>
        {look === "edit" ? <Icon name="pencil" /> : children}
      </button>
      {open ? (
        <EditSheet title={title} closed={closed} saved={saved} {...edit} />
      ) : null}
    </>
  );
}

/** The dialog by itself, for what is opened by something else than a control of its own: a region of a map. `saved`: in the place of closing it and saying so. */
export function EditSheet({ title, closed, saved, ...edit }: Omit<Edit, "open"> & { closed: () => void; saved?: (done: Done) => void }) {
  const say = useSay();
  const told = (done: Done) => {
    closed();
    say(done);
  };
  return (
    <Sheet title={title} closed={closed}>
      <EditForm saved={saved ?? told} {...edit} />
    </Sheet>
  );
}

/** The form in its sheet: what scrolls, and the foot. */
function EditForm({ action, fields, about, note, save, remove, turn, copy, saved }: Omit<Edit, "open" | "title"> & { saved: (done: Done) => void }) {
  const close = useCloseSheet();
  return (
    <Saved.Provider
      value={(done) => {
        close();
        saved(done);
      }}
    >
      <NoticeForm action={action} className="flex min-h-0 flex-1 flex-col px-4 *:[[role=alert]]:mb-3 *:[[role=alert]]:shrink-0" submit={<Foot save={save} remove={remove} turn={turn} copy={copy} />}>
        <div className="-mx-4 flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain px-4 pt-1 pb-4">
          {about}
          {fields}
          {note}
        </div>
      </NoticeForm>
    </Saved.Provider>
  );
}

const nothing: NoticeAction = async () => null;
/** With large text the foot keeps to two lines on a narrow phone, so that the fields have their room. */
const small = "cursor-pointer text-[min(var(--text-label),6vw)]!";

function Foot({ save = "Salvar", remove, turn, copy }: { save?: string; remove?: Removal; turn?: Turn; copy?: string }) {
  const leave = useLeaveSheet();
  const [armed, setArmed] = useState(false);
  const [gone, run, pending] = useNoticeAction(remove?.action ?? nothing, remove?.said ?? "Excluído.");
  const [turned, runTurn, turning] = useNoticeAction(turn?.action ?? nothing, turn?.said ?? "Salvo.");
  const notice = gone.notice ?? turned.notice;
  return (
    <>
      {notice ? (
        <Notice kind="danger" role="alert">
          {notice}
        </Notice>
      ) : null}
      <div className="-mx-4 flex shrink-0 flex-wrap items-center gap-x-[min(1rem,4vw)] border-t border-line px-4 py-3 [&_:is(a,button)]:min-h-[min(2.75rem,14vw)]">
        {remove ? (
          <p role="status" className="basis-full pb-1 text-meta text-muted empty:hidden">
            {armed ? remove.also : null}
          </p>
        ) : null}
        {copy ? (
          <Link href={copy} className={`relative px-[min(1.25rem,5vw)]! ${button.secondary}`}>
            <Icon name="copy" size={20} />
            Duplicar
            <LinkPending />
          </Link>
        ) : null}
        {turn ? (
          <WorkButton kind="text" pending={turning} onClick={() => leave(() => startTransition(() => runTurn(formOf(turn.values))))} className={small}>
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
          <LeaveButton className={`${button.text} ${small}`}>Cancelar</LeaveButton>
          <SubmitButton kind="primary">{save}</SubmitButton>
        </div>
      </div>
    </>
  );
}
