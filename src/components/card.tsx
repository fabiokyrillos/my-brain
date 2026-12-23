import Link from "next/link";
import type { Release } from "@/lib/releases";
import { shortDay } from "@/lib/time";
import { Badge } from "./badge";
import { Icon, type IconName } from "./icons";
import { LinkPending } from "./link-pending";

/** A list of things known by their picture: one column on a phone, two or three where the page has the room. `one`: always one, for what is known by its words. */
export function Cards({ one = false, children }: { one?: boolean; children: React.ReactNode }) {
  return <ul className={one ? "flex flex-col gap-2.5" : "grid gap-3 @min-[46rem]/page:grid-cols-2 @min-[63rem]/page:grid-cols-3"}>{children}</ul>;
}

/** One of them, a link as a whole: the picture (88 px) at the left, the name, a line of facts for each of `lines`, and an `amount` as the last of them. */
export function Card({ href, picture, title, lines, amount, badge }: { href: string; picture: React.ReactNode; title: string; lines: (string | null | undefined | false)[]; amount?: string; badge?: React.ReactNode }) {
  return (
    <li className="relative flex min-w-0 flex-wrap items-start gap-3 rounded-card border border-line bg-white p-2">
      {picture}
      <div className="flex min-w-0 flex-1 basis-36 flex-col items-start gap-0.5 py-1 pr-1 wrap-anywhere">
        <h3 className="max-w-full font-display text-heading text-ink">
          <Link href={href} className="after:absolute after:inset-0 after:rounded-card">
            {title}
            <LinkPending />
          </Link>
        </h3>
        {lines.filter(Boolean).map((line) => (
          <p key={String(line)} className="text-meta text-muted">
            {line}
          </p>
        ))}
        {amount ? <p className="text-[min(0.875rem,6vw)] font-bold whitespace-nowrap">{amount}</p> : null}
        {badge}
      </div>
    </li>
  );
}

/** The icon of a kind in a tile, at the left of a card or of a row. `on`: what it stands on, so that the tile shows. */
export const IconTile = ({ icon, on = "surface" }: { icon: IconName; on?: "white" | "surface" }) => (
  <span className={`grid size-10 shrink-0 place-items-center self-start rounded-field ${on === "white" ? "bg-surface" : "bg-white"}`}>
    <Icon name={icon} />
  </span>
);

/**
 * The same for what is known by its words (a record): on the grey of a block, the icon of its kind (`icon`) in a tile, the
 * title in two lines at most, a line of facts, `foot` when there is more to say, and a chevron. `here`: it is the one open
 * beside the list.
 */
export function WordCard({ href, icon, title, line, foot, here = false }: { href: string; icon: IconName; title: string; line: string; foot?: React.ReactNode; here?: boolean }) {
  return (
    <li
      className={`relative flex min-w-0 flex-wrap items-center gap-3 overflow-hidden rounded-block border p-3 has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-ink ${here ? "border-ink bg-white pl-4 before:absolute before:inset-y-0 before:left-0 before:w-1.5 before:bg-accent" : "border-transparent bg-surface"}`}
    >
      <IconTile icon={icon} on={here ? "white" : "surface"} />
      <div className="flex min-w-0 flex-1 basis-32 flex-col gap-1 wrap-anywhere">
        <h3 className="line-clamp-2 text-body font-semibold text-ink">
          <Link href={href} scroll={false} aria-current={here ? "true" : undefined} className="outline-none after:absolute after:inset-0">
            {title}
            <LinkPending />
          </Link>
        </h3>
        <p className="text-meta text-muted">{line}</p>
        {foot ? <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-meta text-muted">{foot}</div> : null}
      </div>
      <Icon name="right" size={18} className="ml-auto shrink-0 text-muted" />
    </li>
  );
}

/** A version of the app, to read: its number, how big it is and its day, then its name and what changed. `current`: the one in use. */
export function VersionCard({ version, size, date, name, lines, current }: Release & { current: boolean }) {
  return (
    <li className="flex min-w-0 flex-col gap-2 rounded-block bg-surface p-4 wrap-anywhere">
      <div className="flex min-h-7 flex-wrap items-center gap-x-2 gap-y-1">
        <h2>{version}</h2>
        <Badge look="line">{size}</Badge>
        {current ? <Badge look="accent">atual</Badge> : null}
        <span className="ml-auto text-meta text-muted">{`${shortDay(date)} ${date.slice(0, 4)}`}</span>
      </div>
      {name ? <p className="font-bold">{name}</p> : null}
      <ul className="flex list-disc flex-col gap-1 pl-5">
        {lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </li>
  );
}

/** The same where the picture is most of it: two columns on a phone, three or four where the page has the room. */
export function Tiles({ children }: { children: React.ReactNode }) {
  return <ul className="grid grid-cols-2 gap-x-3 gap-y-5 @min-[46rem]/page:grid-cols-3 @min-[63rem]/page:grid-cols-4">{children}</ul>;
}

/** One of them, a link as a whole: the picture (4:3), and under it the name and its lines. */
export function Tile({ href, picture, title, lines }: { href: string; picture: React.ReactNode; title: string; lines: string[] }) {
  return (
    <li className="relative flex min-w-0 flex-col gap-2">
      {picture}
      <div className="flex min-w-0 flex-col gap-0.5 wrap-anywhere">
        <h3 className="font-display text-heading text-ink">
          <Link href={href} className="after:absolute after:inset-0 after:rounded-card">
            {title}
            <LinkPending />
          </Link>
        </h3>
        {lines.map((line) => (
          <p key={line} className="text-meta text-muted">
            {line}
          </p>
        ))}
      </div>
    </li>
  );
}

/** The first of the tiles, when one matters more than the others: across two columns, on ink, its picture (120 px) at the left. */
export function MainTile({ href, picture, label, title, lines }: { href: string; picture: React.ReactNode; label: string; title: string; lines: (string | false)[] }) {
  return (
    <li className="relative col-span-2 flex min-w-0 flex-wrap items-center gap-4 self-start rounded-block bg-ink p-4 text-white">
      {picture}
      <div className="flex min-w-0 flex-1 basis-36 flex-col gap-1 wrap-anywhere">
        <p className="text-meta">{label}</p>
        <h3 className="font-display text-title font-extrabold text-white">
          <Link href={href} className="after:absolute after:inset-0 after:rounded-block">
            {title}
            <LinkPending />
          </Link>
        </h3>
        {lines.filter(Boolean).map((line) => (
          <p key={String(line)} className="text-label">
            {line}
          </p>
        ))}
      </div>
    </li>
  );
}
