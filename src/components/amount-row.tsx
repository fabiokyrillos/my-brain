import Link from "next/link";
import { Icon } from "./icons";
import { LinkPending } from "./link-pending";

/** An amount at the end of a line of a list: with large text it stops growing where seven figures would pass the edge. */
export const lineAmount = "text-[min(1rem,6vw)]";
/** The same for one of any length, up to nine figures with a sign, with an arrow after it. */
export const amountSize = (amount: string) => (amount.length > 15 ? "text-[min(1rem,4.6vw)]" : amount.length > 13 ? "text-[min(1rem,5.5vw)]" : lineAmount);

/** The bar under a line of a list of amounts: its length against the largest of them. */
export const Length = ({ value, largest }: { value: number; largest: number }) => (
  <div aria-hidden className="h-1.5 rounded-full bg-line">
    <div className="h-1.5 rounded-full bg-ink" style={{ width: `${largest > 0 ? Math.max((value / largest) * 100, 0) : 0}%` }} />
  </div>
);

/** The look of the chosen line: over the padding of its block, so that its words and its amount stay where they were. */
const here =
  "-mx-3 overflow-hidden rounded-card border border-ink bg-white px-[calc(0.75rem-1px)] py-[calc(0.375rem-1px)] before:absolute before:inset-y-0 before:left-0 before:w-1.5 before:bg-accent has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-ink";

/**
 * A line of a list of amounts, which leads somewhere when it has an `href`: a name, its `amount` in words, and under them a bar, its `value`
 * against the `largest` of the list. `beside`: after the name; `meta`: a line under it; `under`: the last line, how many it is made of;
 * `away`: it leads to another page, and an arrow says so; `stay`: it changes this one, which does not move; `chosen`: it is the
 * one that the page shows, marked as the record that is open beside its list.
 */
export function AmountRow({ name, href, amount, tone = "", value, largest, beside, meta, under, away = false, stay = false, chosen = false }: { name: string; href?: string; amount: string; tone?: string; value: number; largest: number; beside?: React.ReactNode; meta?: string; under?: string; away?: boolean; stay?: boolean; chosen?: boolean }) {
  return (
    <li className={`relative ${chosen ? here : "py-1.5"}`}>
      <div className="flex min-h-8 flex-wrap items-center gap-x-3 py-1">
        <span className="min-w-0 flex-1 basis-24 wrap-anywhere">
          {href ? (
            <Link href={href} scroll={stay ? false : undefined} aria-current={chosen ? "true" : undefined} className={`after:absolute after:inset-0 ${chosen ? "outline-none" : ""}`}>
              {name}
              <LinkPending />
            </Link>
          ) : (
            name
          )}
          {beside}
          {meta ? <span className="block pb-1 text-meta text-muted">{meta}</span> : null}
        </span>
        <span className={`ml-auto flex shrink-0 items-center gap-1 font-bold whitespace-nowrap ${amountSize(amount)}`}>
          <span className={tone}>{amount}</span>
          {away ? <Icon name="right" size={18} className="text-muted" /> : null}
        </span>
      </div>
      <Length value={value} largest={largest} />
      {under ? <p className="pt-1 text-meta text-muted">{under}</p> : null}
    </li>
  );
}
