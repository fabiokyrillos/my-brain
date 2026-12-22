import Link from "next/link";
import { Disclosure } from "./disclosure";
import { type Edit, EditDialog } from "./edit-dialog";
import { Icon } from "./icons";
import { LinkPending } from "./link-pending";
import type { Opens } from "./page";

/** A section of a page: a grey block with its heading at the left and at most one control at the right. */
export function Block({
  title,
  count,
  action,
  opens,
  id,
  children,
}: {
  title?: string;
  /** How many things it holds, "5 lugares", at the right of the heading; with `opens`, only on a computer. */
  count?: string;
  action?: React.ReactNode;
  opens?: Opens;
  id?: string;
  children?: React.ReactNode;
}) {
  // The heading takes the focus when the last item of the block leaves it.
  const name = title ? (
    <h2 tabIndex={-1} className="first-letter:uppercase">
      {title}
    </h2>
  ) : null;
  const heading =
    name && count ? (
      <div className="flex flex-wrap items-center justify-between gap-x-3">
        {name}
        <span className={`text-label text-muted ${opens ? "max-lg:hidden" : ""}`}>{count}</span>
      </div>
    ) : (
      name
    );
  return (
    <section id={id} className="flex min-w-0 scroll-mt-4 flex-col gap-2 rounded-block bg-surface p-4 [--gutter:1rem]">
      {opens ? (
        <Disclosure head={heading} label={opens.label} wide={opens.wide}>
          {opens.form}
        </Disclosure>
      ) : heading ? (
        <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 *:first:grow">
          {heading}
          {action}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export function Rows({ label, children }: { label?: string; children: React.ReactNode }) {
  return (
    <ul aria-label={label} className="divide-y divide-line">
      {children}
    </ul>
  );
}

/**
 * One line of a block. `lead`: a slot 44 px wide (a Tick, a DayMonth, an icon); then the title and its second line;
 * then an amount or a control. `href` makes the whole line a link. `edit`: the dialog that edits it, opened by a pencil at
 * its end, or by the whole line. `opens`: what opens under the line, by a "⋯" or, for one field, a pencil.
 */
export function Row({
  lead,
  title,
  meta,
  trail,
  href,
  edit,
  opens,
  quiet = false,
  id,
  children,
}: {
  lead?: React.ReactNode;
  title: React.ReactNode;
  meta?: React.ReactNode;
  trail?: React.ReactNode;
  href?: string;
  /** `name`: what the control is called, "Editar: …". */
  edit?: Edit & { name: string; look?: "line" | "edit" };
  opens?: { form: React.ReactNode; look: "more" | "edit"; label: string };
  /** No longer current: an inactive cost, a trip that is over. */
  quiet?: boolean;
  /** Where an address may lead: "#parada-…". */
  id?: string;
  /** What else the line shows, under its words. */
  children?: React.ReactNode;
}) {
  const line = (
    <div className="flex min-h-11 flex-wrap items-center gap-1">
      {lead ? <span className="-ml-2 grid min-h-11 w-11 shrink-0 place-items-center self-start">{lead}</span> : null}
      <div className={`flex min-w-0 flex-1 basis-16 flex-col wrap-anywhere ${quiet ? "text-muted" : ""}`}>
        {href ? (
          <Link href={href} className="after:absolute after:inset-0">
            {title}
            <LinkPending />
          </Link>
        ) : edit?.look === "line" ? (
          <EditDialog {...edit} look="line">
            {title}
          </EditDialog>
        ) : (
          <span>{title}</span>
        )}
        {meta ? <span className="text-meta text-muted">{meta}</span> : null}
        {children}
      </div>
      {trail ? <div className="ml-auto shrink-0 pl-2 text-right">{trail}</div> : null}
      {edit && edit.look !== "line" ? (
        <div className="shrink-0 self-start">
          <EditDialog {...edit} look="edit" />
        </div>
      ) : null}
    </div>
  );
  return (
    <li id={id} className="relative min-h-13 scroll-mt-4 py-1">
      {opens ? (
        <Disclosure head={line} label={opens.label} look={opens.look}>
          {opens.form}
        </Disclosure>
      ) : (
        line
      )}
    </li>
  );
}

/** A date for the leading slot of a row: the day over the month. */
export function DayMonth({ date }: { date: string }) {
  const month = new Intl.DateTimeFormat("pt-BR", { month: "short", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`)).replace(".", "");
  return (
    <span className="flex flex-col items-center leading-none">
      <span className="font-bold">{Number(date.slice(8, 10))}</span>
      <span className="text-nav text-muted">{month}</span>
    </span>
  );
}

/** What is past its day, in words, with an icon: never by colour alone. */
export function Late({ children }: { children: React.ReactNode }) {
  return (
    <span className="text-danger">
      <Icon name="warning" size={14} stroke={2.4} className="mr-1 inline-block align-[-2px]" />
      {children}
    </span>
  );
}

/** What stands where a list would be: one sentence, and how to begin when it does not go without saying. */
export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="text-muted">{children}</p>;
}
