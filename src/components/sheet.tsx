"use client";

import { createContext, useContext, useId, useLayoutEffect, useRef } from "react";
import { Icon } from "./icons";

const Close = createContext(() => {});
/** Closes the sheet that this is in: until it is closed, nothing behind it takes the focus. */
export const useCloseSheet = () => useContext(Close);

/**
 * The one shape of a dialog that a page opens: a sheet at the foot of a phone, a centred box on a computer, with its name
 * and "Fechar" at the top. It opens as it is mounted, with the focus on its first field; `closed` is told when it closes.
 */
export function Sheet({ title, closed, children }: { title: React.ReactNode; closed: () => void; children: React.ReactNode }) {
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
        <button type="button" aria-label="Fechar" onClick={close} className="relative z-1 grid size-11 shrink-0 cursor-pointer place-items-center rounded-full">
          <Icon name="close" />
        </button>
      </div>
      <Close.Provider value={close}>{children}</Close.Provider>
    </dialog>
  );
}
