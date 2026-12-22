"use client";

import { startTransition, useId, useLayoutEffect, useRef, useState } from "react";
import { button } from "./button";
import { ConfirmButton } from "./confirm-button";
import { type Removal, idForm } from "./delete-form";
import { Saved, useSaved } from "./disclosure";
import { useSay } from "./done-line";
import { Icon } from "./icons";
import { useLeave } from "./leave";
import { Notice } from "./notice";
import { NoticeForm, type NoticeAction, useNoticeAction } from "./notice-form";
import { SubmitButton } from "./submit-button";

/** What a dialog edits: the fields of one form, what is only read above them, and how the thing is deleted. */
export type Edit = {
  /** The dialog's name: "Editar lançamento". */
  title: string;
  action: NoticeAction;
  fields: React.ReactNode;
  about?: React.ReactNode;
  /** Under the fields: what the person should know before saving. */
  note?: React.ReactNode;
  remove?: Removal;
  /** An address may open it. */
  open?: boolean;
};

const round = "relative z-1 grid size-11 shrink-0 cursor-pointer place-items-center rounded-full";
const LOOKS = {
  /** The whole row, which is `relative`, answers to the press. */
  line: "cursor-pointer text-left after:absolute after:inset-0",
  edit: round,
  link: `${button.text} cursor-pointer`,
};

/**
 * The one way to edit something with more than one field: a control, and the dialog it opens. `look`: a row's own title
 * ("line"), a pencil ("edit") or words ("link"). The form is made when it opens, so it always starts with what is saved.
 */
export function EditDialog({ look, name, children, open: first = false, ...edit }: Edit & { look: keyof typeof LOOKS; name?: string; children?: React.ReactNode }) {
  const [open, setOpen] = useState(first);
  const trigger = useRef<HTMLButtonElement>(null);
  const remember = useLeave(trigger);
  const say = useSay();
  const outer = useSaved();

  const closed = () => {
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  };
  const saved = (said: string) => {
    remember();
    closed();
    if (outer) outer(said);
    else say({ text: said });
  };

  return (
    <>
      <button ref={trigger} type="button" aria-haspopup="dialog" aria-label={name} onClick={() => setOpen(true)} className={LOOKS[look]}>
        {look === "edit" ? <Icon name="pencil" /> : children}
      </button>
      {open ? <Sheet closed={closed} saved={saved} {...edit} /> : null}
    </>
  );
}

/** A sheet at the foot of a phone, a centred box on a computer: the head, what scrolls, and the foot. */
function Sheet({ title, action, fields, about, note, remove, closed, saved }: Omit<Edit, "open"> & { closed: () => void; saved: (said: string) => void }) {
  const box = useRef<HTMLDialogElement>(null);
  const id = useId();
  const close = () => box.current?.close();

  useLayoutEffect(() => {
    box.current?.showModal();
    const first = box.current?.querySelector<HTMLElement>("form [data-focus]") ?? box.current?.querySelector<HTMLElement>("form :is(input:not([type=hidden]), select, textarea)");
    first?.focus();
  }, []);

  return (
    <dialog
      ref={box}
      aria-labelledby={id}
      onClose={closed}
      // What the dialog is in would close too.
      onKeyDown={(e) => e.key === "Escape" && e.stopPropagation()}
      className="inset-x-0 top-auto bottom-0 m-0 max-h-[90dvh] w-full max-w-none flex-col overflow-hidden rounded-t-block bg-white pb-[env(safe-area-inset-bottom)] text-left text-body font-medium whitespace-normal text-ink backdrop:bg-ink/50 open:flex lg:inset-0 lg:m-auto lg:h-fit lg:max-w-[520px] lg:rounded-block"
    >
      <div className="flex items-center justify-between gap-3 py-2 pr-2 pl-4">
        <h2 id={id} className="min-w-0">
          {title}
        </h2>
        <button type="button" aria-label="Fechar" onClick={close} className={round}>
          <Icon name="close" />
        </button>
      </div>
      <Saved.Provider
        value={(said) => {
          // Until it is closed, nothing behind it takes the focus.
          close();
          saved(said);
        }}
      >
        <NoticeForm action={action} className="flex min-h-0 flex-1 flex-col px-4 *:[[role=alert]]:mb-3 *:[[role=alert]]:shrink-0" submit={<Foot cancel={close} remove={remove} />}>
          <div className="-mx-4 flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain px-4 pt-1 pb-4">
            {about}
            {fields}
            {note}
          </div>
        </NoticeForm>
      </Saved.Provider>
    </dialog>
  );
}

const nothing: NoticeAction = async () => null;

function Foot({ cancel, remove }: { cancel: () => void; remove?: Removal }) {
  const [armed, setArmed] = useState(false);
  const [gone, run, pending] = useNoticeAction(remove?.action ?? nothing, remove?.said ?? "Excluído.");
  return (
    <>
      {gone.notice ? (
        <Notice kind="danger" role="alert">
          {gone.notice}
        </Notice>
      ) : null}
      <div className="-mx-4 flex shrink-0 flex-wrap items-center gap-x-4 border-t border-line px-4 py-3">
        {remove ? (
          <>
            <p role="status" className="basis-full pb-1 text-meta text-muted empty:hidden">
              {armed ? remove.also : null}
            </p>
            <ConfirmButton
              label={remove.label}
              confirmLabel={remove.confirmLabel}
              pending={pending}
              onArm={setArmed}
              onConfirm={() => startTransition(() => run(idForm(remove.id)))}
              className="min-w-0 flex-1 basis-22"
            />
          </>
        ) : null}
        <div className="ml-auto flex flex-wrap items-center justify-end gap-x-4">
          <button type="button" onClick={cancel} className={`${button.text} cursor-pointer`}>
            Cancelar
          </button>
          <SubmitButton kind="primary">Salvar</SubmitButton>
        </div>
      </div>
    </>
  );
}
