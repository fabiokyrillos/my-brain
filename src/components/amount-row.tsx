import Link from "next/link";
import { Icon } from "./icons";
import { LinkPending } from "./link-pending";

/** An amount at the end of a line of a list: with large text it stops growing where seven figures would pass the edge. */
export const lineAmount = "text-[min(1rem,6vw)]";

/** The bar under a line of a list of amounts: its length against the largest of them. */
export const Length = ({ value, largest }: { value: number; largest: number }) => (
  <div aria-hidden className="h-1.5 rounded-full bg-line">
    <div className="h-1.5 rounded-full bg-ink" style={{ width: `${largest > 0 ? Math.max((value / largest) * 100, 0) : 0}%` }} />
  </div>
);

/**
 * A line of a list of amounts, which leads somewhere when it has an `href`: a name, its `amount` in words, and under them a bar, its `value`
 * against the `largest` of the list. `beside`: after the name; `meta`: a line under it; `under`: the last line, how many it is made of;
 * `away`: it leads to another page, and an arrow says so.
 */
export function AmountRow({ name, href, amount, tone = "", value, largest, beside, meta, under, away = false }: { name: string; href?: string; amount: string; tone?: string; value: number; largest: number; beside?: React.ReactNode; meta?: string; under?: string; away?: boolean }) {
  return (
    <li className="relative py-1.5">
      <div className="flex min-h-8 flex-wrap items-center gap-x-3 py-1">
        <span className="min-w-0 flex-1 basis-24 wrap-anywhere">
          {href ? (
            <Link href={href} className="after:absolute after:inset-0">
              {name}
              <LinkPending />
            </Link>
          ) : (
            name
          )}
          {beside}
          {meta ? <span className="block pb-1 text-meta text-muted">{meta}</span> : null}
        </span>
        <span className={`ml-auto flex shrink-0 items-center gap-1 font-bold ${lineAmount}`}>
          <span className={tone}>{amount}</span>
          {away ? <Icon name="right" size={18} className="text-muted" /> : null}
        </span>
      </div>
      <Length value={value} largest={largest} />
      {under ? <p className="pt-1 text-meta text-muted">{under}</p> : null}
    </li>
  );
}
