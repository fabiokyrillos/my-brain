"use client";

import Link from "next/link";
import { Icon } from "./icons";
import { LinkPending } from "./link-pending";
import { Sheet, sheetBody, useSheet } from "./sheet";

/** What stands under the list of a page and is not of the day: each one quiet line, which opens the rest. One with nothing behind it is not there. */
export const QuietLines = ({ children }: { children: React.ReactNode }) => <div className="flex min-w-0 flex-col divide-y divide-line border-y border-line empty:hidden">{children}</div>;

const look = "press relative flex min-h-12 w-full items-center gap-3 py-1 text-left text-label font-normal text-muted";
const Words = ({ children }: { children: React.ReactNode }) => (
  <>
    <span className="min-w-0 flex-1 wrap-anywhere">{children}</span>
    <Icon name="right" size={18} className="shrink-0" />
  </>
);

/** One that leads to a page. */
export const QuietLink = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <Link href={href} className={look}>
    <Words>{children}</Words>
    <LinkPending />
  </Link>
);

/** What stands still for too long (`words`: chores, reminders), only counted, which leads to "Pendências". `part`: where it is there. */
export const StillLine = ({ words, part }: { words: string; part?: string }) => <QuietLink href={part ? `/pendencias#${part}` : "/pendencias"}>{words}</QuietLink>;

/** One that opens a sheet. `open`: an address may open it; what is chosen in it may be in the address too, and it stays open. `label`: its words, when it shows a drawing. */
export function QuietSheet({ title, words, label, open: first = false, children }: { title: string; words: React.ReactNode; label?: string; open?: boolean; children: React.ReactNode }) {
  const { open, opener, show, closed } = useSheet(first);
  return (
    <>
      <button ref={opener} type="button" aria-haspopup="dialog" aria-label={label} onClick={() => show()} className={look}>
        <Words>{words}</Words>
      </button>
      {open ? (
        <Sheet stays title={title} field={false} closed={closed} opener={opener}>
          <div className={sheetBody}>{children}</div>
        </Sheet>
      ) : null}
    </>
  );
}
