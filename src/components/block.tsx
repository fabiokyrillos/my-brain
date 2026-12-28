import Link from "next/link";
import type { Tone } from "@/lib/late";
import { shortMonth } from "@/lib/time";
import { type Edit, EditDialog } from "./edit-dialog";
import { Icon, type IconName } from "./icons";
import { LinkPending } from "./link-pending";
import type { Opens } from "./page";
import { Opener } from "./sheet";
import { type Ground, Surface } from "./surface";

/**
 * A section of a page: its heading at the left and at most one control at the right, then what it holds. A list stands on
 * the page itself; `on` gives another ground to what is no list (`Surface`).
 */
export function Block({
  title,
  icon,
  count,
  figure,
  under,
  none,
  action,
  opens,
  id,
  on = "ground",
  cards = false,
  children,
}: {
  title?: string;
  /** What its heading means, before it: a warning. */
  icon?: IconName;
  /** How many things it holds, "5 lugares", at the right of the heading, or right after it when a control stands there. */
  count?: React.ReactNode;
  /** Over a table: what it adds up to, right after its name, as the server gave it. */
  figure?: React.ReactNode;
  /** One line under the two: what that figure is, and what else is to be known of all of it. */
  under?: React.ReactNode;
  /** While it holds nothing: one quiet line in the place of its heading, which only a screen reader is told. */
  none?: string;
  action?: React.ReactNode;
  /** One control and the form it opens in a sheet; or two, for a block that holds two kinds of thing. */
  opens?: Opens | Opens[];
  id?: string;
  on?: Ground;
  /** It holds cards or other blocks, which stand further apart than rows. */
  cards?: boolean;
  children?: React.ReactNode;
}) {
  // The heading takes the focus when the last item of the block leaves it.
  const name = title ? (
    <h2 tabIndex={-1} className={none ? "sr-only" : "first-letter:uppercase"}>
      {icon ? <Icon name={icon} size={20} stroke={2.4} className="mr-2 inline-block align-[-3px] text-warning" /> : null}
      {title}
    </h2>
  ) : null;
  const controls = [opens ?? []].flat();
  const heading =
    name && none ? (
      <div className="relative">
        {name}
        <Empty>{none}</Empty>
      </div>
    ) : name && figure ? (
      <div className="flex min-w-0 flex-wrap items-baseline gap-x-3">
        {name}
        <p className="font-display text-title-2 whitespace-nowrap untabled:hidden">{figure}</p>
      </div>
    ) : name && count ? (
      <div className={`flex flex-wrap items-baseline gap-x-3 ${controls.length > 0 ? "" : "justify-between"}`}>
        {name}
        <span className="text-label text-muted">{count}</span>
      </div>
    ) : (
      name
    );
  return (
    <Surface as="section" on={on} id={id} className={`flex min-w-0 under-top flex-col ${cards ? "gap-3" : "gap-2"}`}>
      {controls.length > 0 ? (
        // The controls go above the head when there is no room for both, which happens with large text.
        <div className="flex min-h-control flex-wrap-reverse items-end justify-between gap-2">
          <div className="min-w-0 grow basis-24 self-center">{heading}</div>
          <div className="ml-auto flex max-w-full flex-wrap gap-2">
            {action}
            {controls.map(({ form, ...control }) => (
              <Opener key={control.label} dock="main" {...control}>
                {form}
              </Opener>
            ))}
          </div>
        </div>
      ) : heading ? (
        <div className="flex min-h-control flex-wrap items-center justify-between gap-x-3 gap-y-2 *:first:grow">
          {heading}
          {action}
        </div>
      ) : null}
      {under ? <p className="-mt-2 text-label font-normal text-muted untabled:hidden">{under}</p> : null}
      {children}
    </Surface>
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
        <span aria-hidden className="inline-flex min-h-control items-center gap-1.5 self-end text-label font-semibold">
          {go}
          <Icon name="right" size={18} />
        </span>
      ) : null}
    </div>
  );
  return (
    <Surface as="section" pressable className={`flex min-w-0 gap-4 ${over ? "flex-col wide:flex-row wide:items-center" : "flex-wrap items-start"}`}>
      {picture}
      {words}
    </Surface>
  );
}

/** A card that is a link as a whole: its name, with a chevron, and what it shows of the page it leads to. */
export function LinkBlock({ title, href, children }: { title: string; href: string; children: React.ReactNode }) {
  return (
    <Surface as="section" pressable className="flex min-w-0 flex-col gap-3">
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
    </Surface>
  );
}

/**
 * What stands out in a page when it is a day: a tile with the day over the month, then what it is, its name, which opens
 * the dialog that edits it, and how far it is. `today`: the day has come, and the block has the colour of today.
 */
export function DateFeature({ date, label, title, meta, state, today, edit }: { date: string; label: string; title: string; meta: string; state?: React.ReactNode; today: boolean; edit: Edit & { name: string } }) {
  const [day, month] = dayOverMonth(date);
  return (
    <Surface as="section" on={today ? "today" : "card"} pressable className="flex min-w-0 flex-wrap items-start gap-4">
      <span className={`flex size-16 shrink-0 desk:size-13 flex-col items-center justify-center rounded-field leading-none ${today ? "bg-card" : "bg-sunken"}`}>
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
    </Surface>
  );
}

const CLOSE = { two: "-mt-1 *:min-h-12 *:py-0.5 desk:mt-0 desk:*:min-h-row desk:*:py-1", one: "-mt-1 *:min-h-11 *:py-0 desk:mt-0 desk:*:min-h-row desk:*:py-1" };
/** `close`: on a page of many short lists, each line only as high as a finger and its words ask for, `two` lines of them or `one`. */
export function Rows({ label, close, children }: { label?: string; close?: keyof typeof CLOSE; children: React.ReactNode }) {
  return (
    <ul aria-label={label} className={`divide-y divide-line ${close ? CLOSE[close] : ""}`}>
      {children}
    </ul>
  );
}

/**
 * One line of a block. `before`: a control or a mark in a slot of its own, before everything; `lead`: a slot 44 px wide (a Tick, a DayMonth, an icon); then the title and its second line;
 * then an amount or a control. `href` makes the whole line a link. `edit`: the dialog that edits it, opened by a pencil at
 * its end, or by the whole line. `menu`: what else can be done to it, in a sheet, by a "⋯". `roomy`: the
 * row of the lists of Nós, with more air, each line of `meta` cut at the edge (not on a very narrow screen or with large
 * text). `picture`: a square of 48 px, or an `IconTile`, in the place of `lead`; `out`: `href` is a
 * file, or a page of another site, and opens in a new tab. A line that answers to a press as a whole ends in a chevron, and
 * no other does, but for `alike`; `control`, after it, is what else may be done to the thing. `done`: what is over, struck through, with
 * its ways back in `foot`. `alike`: in a list whose rows all open the same kind of thing, whose chevron is not repeated on
 * each; its title is in one line, but for large text, or, with `whole`, in as many as it takes. `pick`: the whole line is the label of a mark, and `foot` is what the marked thing asks for.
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
  dialog = false,
  edit,
  menu,
  leads = false,
  alike = false,
  control,
  done = false,
  pick,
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
  /** That opens a dialog. */
  dialog?: boolean;
  /** `name`: what the control is called, "Editar: …". */
  edit?: Edit & { name: string; look?: "line" | "edit" };
  /** What else can be done to it, behind "⋯": `label` names the control, and `title` the sheet; `fields`: it has something to fill in, and not only buttons. */
  menu?: { label: string; title: React.ReactNode; form: React.ReactNode; fields?: boolean };
  /** Its title is a control of its own that answers for the whole line. */
  leads?: boolean;
  alike?: boolean | "whole";
  /** What may also be done to it, 8 px away from what the line does. */
  control?: React.ReactNode;
  done?: boolean;
  pick?: { name: string; checked: boolean; onChange: () => void };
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
  const pressed = leads || !!href || !!onPress || edit?.look === "line";
  const Line = pick ? "label" : "div";
  // What stands at its end in the first line, a pencil or "⋯", has the other control beside it, and not lower.
  const level = control && !trail && (menu || (edit && edit.look !== "line"));
  const under = foot ? <div className="w-full min-w-0 wrap-anywhere">{foot}</div> : null;
  const line = (
    <Line className={`flex flex-wrap items-center gap-1 ${roomy ? "min-h-10 desk:min-h-8" : "min-h-line"}`}>
      {pick ? (
        <span className="grid min-h-line w-8 shrink-0 items-center self-start">
          <input type="checkbox" checked={pick.checked} onChange={pick.onChange} aria-label={pick.name} className="size-5" />
        </span>
      ) : null}
      {before ? <span className={`-ml-2 grid w-11 shrink-0 place-items-center self-start desk:w-9 ${roomy ? "min-h-10 desk:min-h-8" : "min-h-line"}`}>{before}</span> : null}
      {lead ? <span className={`grid w-11 shrink-0 place-items-center self-start desk:w-9 ${roomy ? "min-h-10 desk:min-h-8" : "min-h-line"} ${before ? "" : roomy ? "-ml-0.5" : "-ml-2"}`}>{lead}</span> : null}
      {picture ? <span className="mr-2 shrink-0 self-start">{picture}</span> : null}
      <div className={`flex min-w-0 flex-1 flex-col wrap-anywhere ${roomy ? "basis-32 *:first:font-semibold" : "basis-16"} ${quiet || done ? "text-muted" : ""}`}>
        {href && out ? (
          <a href={href} target="_blank" rel="noreferrer" className="stretch">
            {title}
          </a>
        ) : href ? (
          <Link href={href} className="stretch">
            <span data-words>{title}</span>
            <LinkPending />
          </Link>
        ) : onPress ? (
          <button type="button" aria-haspopup={dialog ? "dialog" : undefined} onClick={onPress} className="text-left stretch">
            {title}
          </button>
        ) : edit?.look === "line" ? (
          <EditDialog {...edit} look="line">
            <span data-words className={alike === true ? "block font-semibold @min-[18rem]/page:truncate" : alike ? "font-semibold" : undefined}>{title}</span>
          </EditDialog>
        ) : (
          <span data-words className={done ? "line-through decoration-1" : ""}>{title}</span>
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
      {trail || pressed || control ? (
        <div className={`ml-auto flex max-w-full shrink-0 items-center justify-end gap-1 text-right ${roomy ? "flex-wrap" : "pl-2"} ${level ? "self-start" : ""}`}>
          {roomy ? trail : trail ? <div className="min-w-0">{trail}</div> : null}
          {pressed && !alike ? <Icon name="right" size={18} className="text-muted" /> : null}
          {control ? <div className="relative z-over ml-1">{control}</div> : null}
        </div>
      ) : null}
      {edit && edit.look !== "line" ? (
        <div className="shrink-0 self-start">
          <EditDialog {...edit} look="edit" />
        </div>
      ) : null}
      {menu ? (
        <div className="shrink-0 self-start">
          <Opener menu fields={menu.fields} look="more" label={menu.label} title={menu.title}>
            {menu.form}
          </Opener>
        </div>
      ) : null}
      {pick ? null : under}
    </Line>
  );
  return (
    <li id={id} className={`answers relative under-top ${roomy ? "min-h-16 py-3 desk:min-h-11 desk:py-1.5" : alike ? "min-h-14 py-1.5" : "min-h-row py-1"}`}>
      {line}
      {pick ? under : null}
    </li>
  );
}

/** The controls of a `done` line, side by side: what puts it back, and what deletes it. */
export const WaysBack = ({ children }: { children: React.ReactNode }) => <div className="flex flex-wrap items-start justify-between gap-3 pb-1.5">{children}</div>;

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

const TONES: Record<Tone, string> = { quiet: "", warning: "font-semibold text-warning", danger: "font-semibold text-danger" };
/** The words that say how late a reminder or a chore is, in the tone of src/lib/late.ts, which they never leave to the colour alone. They stay together on one line, unless they are longer than it. */
export const Lateness = ({ tone, children }: { tone: Tone; children: React.ReactNode }) => (tone === "quiet" ? children : <span className={`inline-block max-w-full ${TONES[tone]}`}>{children}</span>);

/** What failed or is wrong, in words, with an icon: never by colour alone. */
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

/**
 * What stands where there is nothing. Alone, one quiet sentence, for a part of a page that is often without anything. With
 * a `title`, a place that nobody has used yet: one short sentence, one line of what it is for, and what begins it, as a
 * button: `opens`, the form that the head of the block would open, which then is not there too, or `action`. `whole`: it
 * stands for the whole screen, on a card of its own, and a phone has the button there; in a part of a page it has the pill.
 */
export function Empty({ title, opens, action, whole = false, children }: { title?: string; opens?: Opens; action?: React.ReactNode; whole?: boolean; children: React.ReactNode }) {
  if (!title) return <p className="text-muted">{children}</p>;
  const { form, ...control } = opens ?? { form: null, label: "" };
  const words = (
    <>
      {whole ? <h2 className="text-title-1 font-extrabold">{title}</h2> : <p className="font-semibold">{title}</p>}
      <p className="max-w-prose text-muted">{children}</p>
      {opens || action ? (
        <div className="flex max-w-full flex-wrap gap-2 pt-2">
          {opens ? (
            <Opener look="main" dock={whole ? null : "main"} {...control}>
              {form}
            </Opener>
          ) : null}
          {action}
        </div>
      ) : null}
    </>
  );
  return whole ? (
    <Surface as="section" className="flex flex-col items-start gap-2">
      {words}
    </Surface>
  ) : (
    <div className="flex flex-col items-start gap-1 pb-1">{words}</div>
  );
}
