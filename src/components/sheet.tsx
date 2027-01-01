"use client";

import { createContext, useCallback, useContext, useId, useRef, useState } from "react";
import { FIT, type Height } from "@/lib/sheet-heights";
import { type Dock, useDocked } from "./acts";
import { button } from "./button";
import { Dialog, LeaveButton, dialogTitle, useCloseSheet } from "./dialog";
import { type Done, useSay } from "./done-line";
import { Saved } from "./saved";
import { iconButton } from "./icon-button";
import { Icon, type IconName } from "./icons";
import { useLeave } from "./leave";
import { followSaved } from "./motion";
import { Notice } from "./notice";

/** In pixels of the page. */
export type Under = { x: number; y: number; small?: boolean; up?: boolean };

/** What a sheet shows of being one: a bar at its top, which is dragged. */
export const Grabber = ({ className = "desk:hidden" }: { className?: string }) => <span aria-hidden className={`mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-control ${className}`} />;

/** The same bar of a sheet of two heights: pressed, it goes from one to the other. */
export const TurnBar = ({ height, turn, className }: { height: Height; turn: (height: Height) => void; className: string }) => (
  <button type="button" aria-label={height === "large" ? "Diminuir a janela" : "Aumentar a janela"} onClick={() => turn(height === "large" ? "medium" : "large")} className={`mx-auto flex w-20 shrink-0 cursor-grab items-start justify-center rounded-field desk:hidden ${className}`}>
    <Grabber />
  </button>
);

/** The form in it is the whole sheet: a `NoticeForm` puts its fields in what scrolls, and its button in the foot. */
const Whole = createContext(false);
export const useWholeSheet = () => useContext(Whole);
export const WholeSheet = Whole.Provider;

/**
 * The one sheet: at the foot of a phone, a box in the middle of a computer, with its name and "Fechar" at the top. `size`:
 * the height at which it opens on a phone, half of it for a choice or a few actions, nearly all of it for what has a text
 * field; it is dragged from one to the other, and its bar, pressed, does the same. One that holds only buttons (`fit`) is as
 * high as they are, up to the half, and is only dragged away. `aside`: a control in its head, under its name where there is
 * no room beside it. `under`: on a computer, the point of the page that it opens at, under its control, with nothing dimmed; `small`: a few choices, 18rem wide; `up`: over the control, which has no room under it. `wide`: on a computer, a form in two columns. How it is left is of `Dialog`.
 */
export function Sheet({ title, aside, size = "large", field = size === "large", under, wide, children, ...opened }: { title: React.ReactNode; aside?: React.ReactNode; size?: Height | typeof FIT; field?: boolean; under?: Under | null; wide?: boolean; children: React.ReactNode } & Pick<React.ComponentProps<typeof Dialog>, "closed" | "opener" | "open" | "stays">) {
  const id = useId();
  const [height, setHeight] = useState(size);
  return (
    <Dialog
      field={field}
      aria-labelledby={id}
      turn={height === FIT ? undefined : setHeight}
      data-size={height}
      data-under={under ? `${under.small ? "small" : ""} ${under.up ? "up" : ""}`.trim() : undefined}
      data-wide={wide || undefined}
      style={under ? ({ "--x": `${under.x}px`, "--y": `${under.y}px` } as React.CSSProperties) : undefined}
      className="flex-col overflow-hidden bg-card text-left text-body font-normal whitespace-normal text-ink open:flex data-ghost:flex"
      {...opened}
    >
      <div data-grab className="relative flex shrink-0 touch-none flex-col desk:touch-auto">
        {height === FIT ? (
          <Grabber />
        ) : (
          <TurnBar height={height} turn={setHeight} className="-mb-6 h-11" />
        )}
        <div className={`pointer-events-none flex justify-between pr-2 pb-2 pl-4 *:pointer-events-auto ${height === FIT ? "pt-0.5 desk:pt-2" : "pt-2"} ${aside ? "items-start gap-1" : "items-center gap-3"}`}>
          <div className="pointer-events-none! flex min-w-0 flex-1 flex-wrap items-center gap-x-2 *:not-first:pointer-events-auto">
            <h2 id={id} className={`min-w-0 ${aside ? "min-h-control content-center" : ""} ${dialogTitle}`}>
              {title}
            </h2>
            {aside}
          </div>
          <LeaveButton data-close aria-label="Fechar" className={`relative z-over ${iconButton.bare}`}>
            <Icon name="close" />
          </LeaveButton>
        </div>
      </div>
      <Whole.Provider value={false}>{children}</Whole.Provider>
    </Dialog>
  );
}

/** What scrolls in a sheet, between its name and its foot; `tall`: on a computer it keeps its height while what is in it grows and shrinks. */
export const sheetBody = "flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain px-4 pt-1 pb-4";
export const tall = "desk:basis-[34rem]";
/** A form that takes a whole sheet: its fields scroll, and its button stays in sight. */
export const sheetForm = "flex min-h-0 flex-1 flex-col";
/** The foot of such a form, with the one button as wide as a phone. */
export const sheetFoot = "grid shrink-0 gap-2 border-t border-line px-4 py-3 desk:justify-items-end";

/** The foot of a sheet that is no `NoticeForm`: what went wrong, and its buttons. */
export const SheetFoot = ({ problem, children }: { problem: string | null; children: React.ReactNode }) => (
  <div className="flex shrink-0 flex-col gap-2 border-t border-line px-4 py-3">
    {problem ? (
      <Notice kind="danger" role="alert">
        {problem}
      </Notice>
    ) : null}
    <div className="flex flex-wrap items-center justify-end gap-2">{children}</div>
  </div>
);

/** A control (`opener`) and the sheet it opens. `show` may be told which control was pressed, when there is more than one: the focus goes back to that. */
export function useSheet(first = false) {
  const [open, setOpen] = useState(first);
  const opener = useRef<HTMLElement>(null);
  const show = useCallback((from?: HTMLElement) => {
    if (from) opener.current = from;
    setOpen(true);
  }, []);
  return { open, opener: opener as React.RefObject<HTMLButtonElement | null>, show, closed: () => setOpen(false) };
}

/** A control that has its place in the frame has none on the page. */
export const docked = (dock?: Dock | null) => (!dock || dock === "bar" ? "" : dock === "phone" ? "phone:hidden" : dock === "desk" ? "desk:hidden" : "hidden!");

export const LOOKS = {
  /** The whole row, which is `relative`, answers to the press. */
  line: "text-left stretch",
  edit: `relative z-over ${iconButton.bare}`,
  /** "⋯": what else can be done to a thing. */
  more: `relative z-over ${iconButton.bare}`,
  tonal: button.tonal,
  /** A badge that opens: small to the eye, 44 px to the finger. */
  mark: "relative inline-flex min-h-control max-w-full items-center text-left",
  button: button.secondary,
  /** The one way on from a panel, at its foot: words and a chevron, in the sun on night. */
  way: "press -mb-2 inline-flex min-h-control max-w-full items-center gap-1 self-start rounded-field text-left text-label in-data-[on=panel]:text-sun",
  /** The main action of the page. */
  main: button.primary,
};

export type Opens = {
  /** The control's words, or its name when it is an icon; and, with no `title`, the name of the sheet. */
  label: string;
  title?: React.ReactNode;
  look?: "button" | "main" | "tonal" | "more" | "line";
  /** Before its word, on the page. */
  icon?: IconName;
  /** An address may open it. */
  open?: boolean;
  /** Tried first, with the control that was pressed: when it answers true, there is no sheet. */
  instead?: (from: HTMLElement | null) => boolean;
  /** Its place in the frame (acts.tsx), and then the page does not show it. Null: where the page has it. */
  dock?: Dock | null;
  /** What it is about, for who only hears its words, where another control has the same ones. */
  of?: string;
  /** What it is called there, when that is not its word. */
  named?: string;
  /** What the pill shows of that name, when it is long. */
  short?: string;
  /** It has no control on the page at all, only in the frame. */
  phone?: boolean;
  /** Only the bar of a computer has it. */
  desk?: boolean;
};

/**
 * A control and what it opens, in a sheet: a form that creates something, whose button is the foot; or, with `menu`, what
 * else can be done to a thing (`fields`: with something to fill in too). A save closes it and says so; with `stays`, the form is there for the next one.
 */
export function Opener({ label, title = label, icon, look = "button", open: first = false, instead, dock, of, named = label, short, menu = false, fields = false, stays = false, phone = false, desk, children }: Opens & { menu?: boolean; fields?: boolean; stays?: boolean; children: React.ReactNode }) {
  const { open, opener, show, closed } = useSheet(first);
  const remember = useLeave(opener);
  const say = useSay();
  const press = useCallback((from: HTMLElement) => void (instead?.(from) || show(from)), [instead, show]);
  useDocked(dock ?? undefined, { label: named, short, icon: look === "more" ? "more" : undefined, desk }, press);
  return (
    <>
      {phone ? null : (
        <button ref={opener} type="button" aria-haspopup="dialog" aria-label={look === "more" ? label : of ? `${label}: ${of}` : undefined} onClick={(e) => press(e.currentTarget)} className={`${LOOKS[look]} ${docked(dock)}`}>
          {icon ? <Icon name={icon} size={18} stroke={2.4} /> : null}
          {look === "more" ? <Icon name="more" /> : label}
        </button>
      )}
      {open ? (
        <Sheet title={title} size={!menu ? "large" : fields ? "medium" : FIT} closed={closed} opener={opener}>
          {stays ? (
            <Saved.Provider value={null}>{children}</Saved.Provider>
          ) : (
            <Closing
              said={(done) => {
                remember();
                if (!done.removed) followSaved(opener.current);
                say(done);
              }}
            >
              {menu ? <div className={sheetBody}>{children}</div> : <Whole.Provider value>{children}</Whole.Provider>}
            </Closing>
          )}
        </Sheet>
      ) : null}
    </>
  );
}

/** What is saved in here closes the sheet it is in, and is `said`. */
export function Closing({ said, children }: { said: (done: Done) => void; children: React.ReactNode }) {
  const close = useCloseSheet();
  return (
    <Saved.Provider
      value={(done) => {
        close();
        said(done);
      }}
    >
      {children}
    </Saved.Provider>
  );
}
