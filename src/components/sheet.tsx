"use client";

import { useId } from "react";
import { Dialog, LeaveButton, dialogTitle } from "./dialog";
import { Icon } from "./icons";
import { Notice } from "./notice";

/**
 * The one shape of a dialog that a page opens: a sheet at the foot of a phone, a centred box on a computer, with its name
 * and "Fechar" at the top. It opens as it is mounted, with the focus on its first field; how it is left is of `Dialog`.
 */
export function Sheet({ title, closed, children }: { title: React.ReactNode; closed: () => void; children: React.ReactNode }) {
  const id = useId();
  return (
    <Dialog
      field
      aria-labelledby={id}
      closed={closed}
      className="inset-x-0 top-auto bottom-0 m-0 max-h-[90dvh] w-full max-w-none flex-col overflow-hidden rounded-t-block bg-white pb-[env(safe-area-inset-bottom)] text-left text-body font-medium whitespace-normal text-ink backdrop:bg-ink/50 open:flex lg:inset-0 lg:m-auto lg:h-fit lg:max-w-[520px] lg:rounded-block"
    >
      <div className="flex items-center justify-between gap-3 py-2 pr-2 pl-4">
        <h2 id={id} className={`min-w-0 ${dialogTitle}`}>
          {title}
        </h2>
        <LeaveButton aria-label="Fechar" className="relative z-1 grid size-11 shrink-0 cursor-pointer place-items-center rounded-full">
          <Icon name="close" />
        </LeaveButton>
      </div>
      {children}
    </Dialog>
  );
}

/** What scrolls in a sheet whose foot is a `SheetFoot`; `tall`: it keeps its height while what is in it grows and shrinks. */
export const sheetBody = "flex min-h-0 shrink flex-col gap-3 overflow-y-auto overscroll-contain px-4 pt-1 pb-4";
export const tall = "basis-[34rem]";

/** The foot of a sheet that is no `NoticeForm`: what went wrong, and its buttons. */
export const SheetFoot = ({ problem, children }: { problem: string | null; children: React.ReactNode }) => (
  <div className="flex shrink-0 flex-col gap-2 border-t border-line px-4 py-3">
    {problem ? (
      <Notice kind="danger" role="alert">
        {problem}
      </Notice>
    ) : null}
    <div className="flex flex-wrap items-center justify-end gap-x-4">{children}</div>
  </div>
);
