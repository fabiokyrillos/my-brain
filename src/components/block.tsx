import Link from "next/link";
import { shortMonth } from "@/lib/time";
import { button } from "./button";
import { Controls, Disclosure } from "./disclosure";
import { type Edit, EditDialog } from "./edit-dialog";
import { Icon } from "./icons";
import { LinkPending } from "./link-pending";
import type { Opens } from "./page";

/** A section of a page: a white card with its heading at the left and at most one control at the right. */
export function Block({
  title,
  count,
  none,
  action,
  opens,
  id,
  plain = false,
  foreseen = false,
  children,
}: {
  title?: string;
  /** How many things it holds, "5 lugares", at the right of the heading, or right after it when a control stands there. */
  count?: React.ReactNode;
  /** While it holds nothing: one quiet line in the place of its heading, which only a screen reader is told. */
  none?: string;
  action?: React.ReactNode;
  /** One control and the form it opens; or two, for a block that holds two kinds of thing. */
  opens?: Opens | Opens[];
  id?: string;
  /** No ground of its own: it holds cards or other blocks. */
  plain?: boolean;
  /** All of it is only foreseen: the ground and the dashed edge of a forecast. Its words say so too. */
  foreseen?: boolean;
  children?: React.ReactNode;
}) {
  // The heading takes the focus when the last item of the block leaves it.
  const name = title ? (
    <h2 tabIndex={-1} className={none ? "sr-only" : "first-letter:uppercase"}>
      {title}
    </h2>
  ) : null;
  const many = Array.isArray(opens);
  const wide = !many && opens?.wide;
  const heading =
    name && none ? (
      <div className="relative">
        {name}
        <Empty>{none}</Empty>
      </div>
    ) : name && count ? (
      <div className={`flex flex-wrap items-baseline gap-x-3 ${opens && !wide ? "" : "justify-between"}`}>
        {name}
        <span className={`text-label text-muted ${wide ? "narrow:hidden" : ""}`}>{count}</span>
      </div>
    ) : (
      name
    );
  return (
    <section id={id} className={`flex min-w-0 scroll-mt-4 flex-col ${plain ? "gap-3" : `gap-2 rounded-card p-4 [--gutter:1rem] ${foreseen ? "foreseen" : "raised"}`}`}>
      {many ? (
        <Controls head={heading} items={opens} />
      ) : opens ? (
        <Disclosure head={heading} label={opens.label} wide={opens.wide} open={opens.open} look={opens.main ? "main" : "button"}>
          {opens.form}
        </Disclosure>
      ) : heading ? (
        <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-2 *:first:grow">
          {heading}
          {action}
        </div>
      ) : null}
      {children}
    </section>
  );
}

/**
 * What stands out in a page, one thing at most: a card that is a link as a whole. `label`: what it is; `state`: a
 * `Badge` at the right; `go`: where it leads, in words, at the foot; `picture`: at its left, or, with `over`, above the
 * words where there is no room for two columns.
 */
export function Feature({ label, state, title, href, go, picture, over = false, children }: { label: string; state?: React.ReactNode; title: string; href: string; go?: string; picture?: React.ReactNode; over?: boolean; children?: React.ReactNode }) {
  const words = (
    <div className={`flex min-w-0 flex-col gap-3 ${over ? "wide:flex-1" : "flex-1 basis-36"}`}>
      <div className="flex min-h-8 flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <p className="text-label text-muted">{label}</p>
        {state}
      </div>
      <h2 className="text-title-1 font-extrabold">
        <Link href={href} className="stretch">
          {title}
          <LinkPending />
        </Link>
      </h2>
      {children}
      {go ? (
        <span aria-hidden className={`self-end ${button.text}`}>
          {go}
          <Icon name="right" size={18} />
        </span>
      ) : null}
    </div>
  );
  return (
    <section className={`answers relative flex min-w-0 gap-4 rounded-card raised p-4 ${over ? "flex-col wide:flex-row wide:items-center" : "flex-wrap items-start"}`}>
      {picture}
      {words}
    </section>
  );
}

/** A card that is a link as a whole: its name, with a chevron, and what it shows of the page it leads to. */
export function LinkBlock({ title, href, children }: { title: string; href: string; children: React.ReactNode }) {
  return (
    <section className="answers relative flex min-w-0 flex-col gap-3 rounded-card raised p-4">
      <div className="flex min-h-8 items-center justify-between gap-3">
        <h2 className="min-w-0">
          <Link href={href} className="stretch">
            {title}
            <LinkPending />
          </Link>
        </h2>
        <Icon name="right" />
      </div>
      {children}
    </section>
  );
}

/**
 * What stands out in a page when it is a day: a tile with the day over the month, then what it is, its name, which opens
 * the dialog that edits it, and how far it is. `today`: the day has come, and the block has the colour of today.
 */
export function DateFeature({ date, label, title, meta, state, today, edit }: { date: string; label: string; title: string; meta: string; state?: React.ReactNode; today: boolean; edit: Edit & { name: string } }) {
  const [day, month] = dayOverMonth(date);
  return (
    <section className={`answers relative flex min-w-0 flex-wrap items-start gap-4 rounded-card p-4 ${today ? "border border-control bg-sun-tint" : "raised"}`}>
      <span className={`flex size-16 shrink-0 flex-col items-center justify-center rounded-field leading-none ${today ? "bg-card" : "bg-sunken"}`}>
        <span className="font-display text-title-1 leading-none font-extrabold">{day}</span>
        <span className="text-nav text-muted uppercase">{month}</span>
      </span>
      <div className="flex min-w-0 flex-1 basis-40 flex-col items-start gap-1">
        <p className="text-meta text-muted">{label}</p>
        <h2 tabIndex={-1} className="max-w-full text-title-1 font-extrabold">
          <EditDialog {...edit} look="line">
            {title}
          </EditDialog>
        </h2>
        <p>{meta}</p>
        {state}
      </div>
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
 * One line of a block. `before`: a control or a mark in a slot of its own, before everything; `lead`: a slot 44 px wide (a Tick, a DayMonth, an icon); then the title and its second line;
 * then an amount or a control. `href` makes the whole line a link. `edit`: the dialog that edits it, opened by a pencil at
 * its end, or by the whole line. `opens`: what opens under the line, by a "⋯" or, for one field, a pencil. `roomy`: the
 * row of the lists of Nós, with more air, each line of `meta` cut at the edge (not on a very narrow screen or with large
 * text), and a chevron when it leads somewhere. `picture`: a square of 48 px, or an `IconTile`, in the place of `lead`; `out`: `href` is a
 * file, or a page of another site, and opens in a new tab.
 */
export function Row({
  before,
  lead,
  picture,
  title,
  meta,
  trail,
  href,
  out = false,
  onPress,
  edit,
  opens,
  quiet = false,
  roomy = false,
  foot,
  id,
  children,
}: {
  before?: React.ReactNode;
  lead?: React.ReactNode;
  picture?: React.ReactNode;
  title: React.ReactNode;
  meta?: React.ReactNode;
  trail?: React.ReactNode;
  href?: string;
  out?: boolean;
  /** What the whole line does, when it does not lead to a page. */
  onPress?: () => void;
  /** `name`: what the control is called, "Editar: …". */
  edit?: Edit & { name: string; look?: "line" | "edit" };
  opens?: { form: React.ReactNode; look: "more" | "edit"; label: string };
  /** Not current, or not certain yet: an inactive cost, a trip that is over, what is only foreseen. */
  quiet?: boolean;
  roomy?: boolean;
  /** Its last line, as wide as the row: under its words and its amount. */
  foot?: React.ReactNode;
  /** Where an address may lead: "#parada-…". */
  id?: string;
  /** What else the line shows, under its words. */
  children?: React.ReactNode;
}) {
  const lines = roomy ? [meta].flat().filter(Boolean) : [];
  const line = (
    <div className={`flex flex-wrap items-center gap-1 ${roomy ? "min-h-10" : "min-h-11"}`}>
      {before ? <span className={`-ml-2 grid w-11 shrink-0 place-items-center self-start ${roomy ? "min-h-10" : "min-h-11"}`}>{before}</span> : null}
      {lead ? <span className={`grid w-11 shrink-0 place-items-center self-start ${roomy ? "min-h-10" : "min-h-11"} ${before ? "" : roomy ? "-ml-0.5" : "-ml-2"}`}>{lead}</span> : null}
      {picture ? <span className="mr-2 shrink-0 self-start">{picture}</span> : null}
      <div className={`flex min-w-0 flex-1 flex-col wrap-anywhere ${roomy ? "basis-32 *:first:font-semibold" : "basis-16"} ${quiet ? "text-muted" : ""}`}>
        {href && out ? (
          <a href={href} target="_blank" rel="noreferrer" className="stretch">
            {title}
          </a>
        ) : href ? (
          <Link href={href} className="stretch">
            {title}
            <LinkPending />
          </Link>
        ) : onPress ? (
          <button type="button" onClick={onPress} className="text-left stretch">
            {title}
          </button>
        ) : edit?.look === "line" ? (
          <EditDialog {...edit} look="line">
            {title}
          </EditDialog>
        ) : (
          <span>{title}</span>
        )}
        {roomy ? (
          lines.map((text, i) => (
            <span key={i} className="text-meta text-muted min-[22.5rem]:truncate">
              {text}
            </span>
          ))
        ) : meta ? (
          <span className="text-meta text-muted">{meta}</span>
        ) : null}
        {children}
      </div>
      {trail || (roomy && href) ? (
        <div className={`ml-auto shrink-0 text-right ${roomy ? "flex max-w-full flex-wrap items-center justify-end gap-1" : "pl-2"}`}>
          {trail}
          {roomy && href ? <Icon name="right" size={18} className="text-muted" /> : null}
        </div>
      ) : null}
      {edit && edit.look !== "line" ? (
        <div className="shrink-0 self-start">
          <EditDialog {...edit} look="edit" />
        </div>
      ) : null}
      {foot ? <div className="w-full min-w-0 wrap-anywhere">{foot}</div> : null}
    </div>
  );
  return (
    <li id={id} className={`answers relative scroll-mt-4 ${roomy ? "min-h-16 py-3" : "min-h-13 py-1"}`}>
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

const dayOverMonth = (date: string) =>
  [Number(date.slice(8, 10)), new Intl.DateTimeFormat("pt-BR", { month: "short", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`)).replace(".", "")] as const;

/** A date for the leading slot of a row: the day over the month. */
export function DayMonth({ date }: { date: string }) {
  const [day, month] = dayOverMonth(date);
  return (
    <span className="flex flex-col items-center leading-none">
      <span className="font-semibold">{day}</span>
      <span className="text-nav text-muted">{month}</span>
    </span>
  );
}

/** The same for what is remembered by its month: the month over the year. */
export function MonthYear({ date }: { date: string }) {
  const [month, year] = shortMonth(date).split(" ");
  return (
    <span className="flex flex-col items-center leading-none">
      <span className="font-semibold">{month}</span>
      <span className="text-nav text-muted">{year}</span>
    </span>
  );
}

/** What is past its day, in words, with an icon: never by colour alone. */
export function Late({ children }: { children: React.ReactNode }) {
  return (
    <span className="text-danger">
      <Icon name="danger" size={14} stroke={2.4} className="mr-1 inline-block align-[-2px]" />
      {children}
    </span>
  );
}

/** What is close to its day or has just passed it, and is no fault: the same, in the colour of a warning; a screen reader is told of the icon too. */
export function Warned({ children }: { children: React.ReactNode }) {
  return (
    <span className="relative text-warning">
      <Icon name="warning" size={14} stroke={2.4} className="mr-1 inline-block align-[-2px]" />
      <span className="sr-only">Atenção: </span>
      {children}
    </span>
  );
}

/** What stands where a list would be: one sentence, and how to begin when it does not go without saying. */
export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="text-muted">{children}</p>;
}
