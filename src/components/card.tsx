import Link from "next/link";
import type { Release } from "@/lib/releases";
import { shortDay } from "@/lib/time";
import { Badge } from "./badge";
import { Icon, type IconName } from "./icons";
import { LinkPending } from "./link-pending";
import { Surface, holdsFocus } from "./surface";

/** A list of things known by their picture: one column on a phone, two or three where the page has the room. `one`: always one, for what is known by its words. */
export function Cards({ one = false, children }: { one?: boolean; children: React.ReactNode }) {
  return <ul className={one ? "flex flex-col gap-2.5" : "grid gap-3 @min-[46rem]/page:grid-cols-2 @min-[63rem]/page:grid-cols-3"}>{children}</ul>;
}

/** One of them, a link as a whole: the picture (88 px) at the left, the name, a line of facts for each of `lines`, and an `amount` as the last of them. */
export function Card({ href, picture, title, lines, amount, badge }: { href: string; picture: React.ReactNode; title: string; lines: (string | null | undefined | false)[]; amount?: string; badge?: React.ReactNode }) {
  return (
    <Surface as="li" pressable room="p-2" className="flex min-w-0 flex-wrap items-start gap-3">
      {picture}
      <div className="flex min-w-0 flex-1 basis-36 flex-col items-start gap-0.5 py-1 pr-1 wrap-anywhere">
        <h3 className="max-w-full font-display text-title-2 text-ink">
          <Link href={href} className="stretch">
            {title}
            <LinkPending />
          </Link>
        </h3>
        {lines.filter(Boolean).map((line) => (
          <p key={String(line)} className="text-meta text-muted">
            {line}
          </p>
        ))}
        {amount ? <p className="fit-label/6 font-semibold whitespace-nowrap">{amount}</p> : null}
        {badge}
      </div>
    </Surface>
  );
}

/** A small tile that says what a thing is: the icon of its kind, two letters. `on`: white, where the ground is that of the tile. */
export const Stamp = ({ size = "size-10", on = "well", className = "", children }: { size?: string; on?: "well" | "card"; className?: string; children: React.ReactNode }) => (
  <span aria-hidden className={`grid shrink-0 place-content-center place-items-center rounded-field ${on === "card" ? "bg-card" : "bg-sunken"} ${size} ${className}`}>
    {children}
  </span>
);
/** The icon of a kind in a tile, at the left of a card or of a row. */
export const IconTile = ({ icon, on }: { icon: IconName; on?: "well" | "card" }) => (
  <Stamp on={on} className="self-start">
    <Icon name={icon} />
  </Stamp>
);

/** A version of the app, to read: its number, how big it is and its day, then its name and what changed. `current`: the one in use. */
export function VersionCard({ version, size, date, name, lines, current }: Release & { current: boolean }) {
  return (
    <Surface as="li" className="flex min-w-0 flex-col gap-2 wrap-anywhere">
      <div className="flex min-h-7 flex-wrap items-center gap-x-2 gap-y-1">
        <h2>{version}</h2>
        <Badge look="line">{size}</Badge>
        {current ? <Badge look="here">atual</Badge> : null}
        <span className="ml-auto text-meta text-muted">{`${shortDay(date)} ${date.slice(0, 4)}`}</span>
      </div>
      {name ? <p className="font-semibold">{name}</p> : null}
      <ul className="flex list-disc flex-col gap-1 pl-5">
        {lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </Surface>
  );
}

/** The same where the picture is most of it: two columns on a phone, three or four where the page has the room; `most`: three, in a column of it; `close`: they are cards, whose edges part them, and with large text on a phone one column. */
export function Tiles({ most = 4, close = false, children }: { most?: 3 | 4; close?: boolean; children: React.ReactNode }) {
  return <ul className={`grid ${close ? "grid-cols-1 gap-3 @min-[17rem]/page:grid-cols-2" : "grid-cols-2 gap-x-3 gap-y-5"} ${most === 3 ? "@min-[72rem]/page:grid-cols-3" : "@min-[46rem]/page:grid-cols-3 @min-[63rem]/page:grid-cols-4"}`}>{children}</ul>;
}

/** One of them as a card of its own, for `close`: the picture (3:2, `size-full`) from edge to edge, the name in two lines at most, a line and an `amount`, then a `badge`. */
export function PhotoTile({ href, picture, title, line, amount, badge, className = "" }: { href: string; picture: React.ReactNode; title: string; line: string; amount?: string | null; badge?: React.ReactNode; className?: string }) {
  return (
    <Surface as="li" on="card" pressable room="" className={`flex min-w-0 flex-col overflow-hidden ${holdsFocus} ${className}`}>
      <span className="block aspect-3/2 w-full shrink-0">{picture}</span>
      <div className="flex min-w-0 flex-col gap-0.5 p-3 wrap-anywhere">
        <h3>
          <Link href={href} className="stretch outline-none">
            <span className="line-clamp-2">{title}</span>
            <LinkPending />
          </Link>
        </h3>
        {line ? <p className="text-meta text-muted">{line}</p> : null}
        {amount ? <p className="fit-label/6 font-semibold whitespace-nowrap">{amount}</p> : null}
        {badge ? <p className="pt-0.5">{badge}</p> : null}
      </div>
    </Surface>
  );
}

/** One of them, a link as a whole: the picture (4:3), and under it the name and its lines. */
export function Tile({ href, picture, title, lines }: { href: string; picture: React.ReactNode; title: string; lines: string[] }) {
  return (
    <li className="answers relative flex min-w-0 flex-col gap-2 rounded-card">
      {picture}
      <div className="flex min-w-0 flex-col gap-0.5 wrap-anywhere">
        <h3 className="font-display text-title-2 text-ink">
          <Link href={href} className="stretch">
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
