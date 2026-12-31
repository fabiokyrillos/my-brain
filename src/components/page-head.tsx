import type { Act } from "./acts";
import { Bell } from "./bell";
import type { DeskHead } from "./desk-bar";
import { TopBar } from "./top-bar";
import { AccountButton } from "./version";

/** Width (a column on a phone, the window up to 1600 px on a computer), gutters, gaps between sections, and the room for the bars. */
export const layout =
  "mx-auto flex min-h-dvh w-full max-w-2xl flex-col gap-section px-(--gutter) pt-[calc(var(--safe-top)+0.5rem)] pb-[calc(var(--bar)+1.5rem)] outline-offset-[-2px] phone:has-[[data-strip],[data-pill]]:pb-(--bar) desk:max-w-[100rem] desk:pt-0";

/** The line of a head on a phone keeps clear of the controls of the top bar. */
const clears = (back: boolean, trailing: boolean) => `${back ? "phone:pl-[calc(var(--top)-0.5rem)]" : ""} ${trailing ? "phone:pr-[calc(var(--top)+0.25rem)]" : ""}`;

/**
 * The top of a page. On a computer all of it is in the bar (`DeskBar`, which takes `period`, `part` and the rest). On a
 * phone, its name stands on the page. `name`: what the bar calls it, when that is not its title. `root`: one of the four
 * pages of the bar of a phone, which there has the round buttons of the app at the right. `edit`: the control that edits
 * what the page is named after, which has its place in the frame (`dock`); `trailing`: a phone has a control in its top
 * bar (`edit`, or `more`, what is in its "⋯"). `under`: a line right under the name. `passed`: what the bar of a phone says
 * once the head has gone up, when it is more than the name.
 */
export function PageHead({ title, name = title, passed, back, root = false, edit, more, trailing = Boolean(edit || more), under, ...desk }: { title: React.ReactNode; name?: React.ReactNode; passed?: React.ReactNode; back?: React.ReactNode; root?: boolean; edit?: React.ReactNode; more?: Act[]; trailing?: boolean; under?: React.ReactNode } & DeskHead) {
  return (
    <>
      <TopBar name={name} passed={passed} back={back} root={root} more={more} {...desk} />
      <header data-still className={`flex flex-col ${under ? "" : "desk:hidden"}`}>
        <div className={`flex min-h-(--top) flex-wrap items-center justify-between gap-x-4 gap-y-2 desk:hidden ${clears(Boolean(back), trailing)}`}>
          <h1 className={`min-w-0 ${edit ? "flex-1 wrap-anywhere" : ""}`}>{title}</h1>
          {root ? <RootButtons /> : null}
        </div>
        {under}
      </header>
      {edit}
    </>
  );
}

/** On a phone, at the right of the head of a root page: what is not in the bar. A computer has it in the rail. `night`: on the night of Hoje. */
export function RootButtons({ night = false }: { night?: boolean }) {
  return (
    <div className="flex shrink-0 gap-2 desk:hidden">
      <Bell night={night} />
      <AccountButton night={night} />
    </div>
  );
}
