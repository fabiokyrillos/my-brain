import { Bell } from "./bell";
import { IconButton } from "./icon-button";

/** Width (1040 px of content at most), gutters, gaps between sections, and the room for the bar. */
export const layout =
  "mx-auto flex min-h-dvh w-full max-w-2xl flex-col gap-6 px-(--gutter) pt-6 pb-[calc(var(--bar)+1.5rem)] outline-offset-[-2px] max-lg:has-[[data-strip]]:pb-(--bar) lg:max-w-[69rem] lg:pt-8";

/**
 * The top of a page: its name, and beside it the page's own links. `root`: one of the four pages of the bar, which on a
 * phone has the round buttons of the app at the right. `edit`: the control that edits what the page is named after.
 */
export function PageHead({ title, back, root = false, edit, children }: { title: React.ReactNode; back?: React.ReactNode; root?: boolean; edit?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <header className="flex flex-col">
      {back}
      <div className={`flex min-h-11 flex-wrap justify-between gap-x-4 gap-y-2 ${edit ? "items-start" : "items-center"}`}>
        <h1 className={`min-w-0 ${edit ? "flex-1 pt-1 wrap-anywhere" : ""}`}>{title}</h1>
        {edit}
        {children}
        {root ? <RootButtons /> : null}
      </div>
    </header>
  );
}

/** On a phone, at the right of the head of a root page: what is not in the bar. A computer has it in the rail. */
export function RootButtons() {
  return (
    <div className="flex shrink-0 gap-2 lg:hidden">
      <Bell />
      <IconButton look="raised" href="/mais" name="Conta e mais" icon="person" />
    </div>
  );
}
