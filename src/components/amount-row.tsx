import Link from "next/link";
import { Icon } from "./icons";
import { LinkPending } from "./link-pending";
import { Meter } from "./meter";
import { chosenEdge, holdsFocus } from "./surface";

/** An amount at the end of a line of a list: with large text it stops growing where seven figures would pass the edge. */
export const lineAmount = "fit-body/6";
/** The same for one of any length, up to nine figures with a sign, with an arrow after it. */
export const amountSize = (amount: string) => (amount.length > 15 ? "fit-body/5" : amount.length > 13 ? "fit-body/5.5" : lineAmount);

/** The look of the chosen line: over the padding of its block, so that its words and its amount stay where they were. */
const here = `-mx-3 rounded-card border bg-card px-[calc(0.75rem-1px)] py-[calc(0.375rem-1px)] desk:py-[calc(0.25rem-1px)] ${chosenEdge} ${holdsFocus}`;

/**
 * A line of a list of amounts, which leads somewhere when it has an `href`: a name, its `amount` in words, and under them a bar: how much its
 * `value` is of the `whole` that the lines are parts of; where they make no whole, its length against the `largest` of them, with no track;
 * or a `bar` of its own, `false` for none. `picture`: a square before all of it. `of`: what the amount is a part of, "de R$ …", after it; `beside`: after the name; `meta`: a line under it; `under`: the last line, how many it is made of;
 * `stay`: a press changes this page, which does not move; `chosen`: it is the one that the page shows, marked as the record that
 * is open beside its list, and a press lets it go. A line that is pressed ends in a chevron, or in the "x" of what is let go.
 */
export function AmountRow({ name, href, amount, of, tone = "", value = 0, whole, largest = 0, bar, beside, meta, under, stay = false, chosen = false, picture, className = "" }: {
  name: string;
  href?: string;
  amount: string;
  of?: string;
  tone?: string;
  beside?: React.ReactNode;
  meta?: string;
  under?: React.ReactNode;
  stay?: boolean;
  chosen?: boolean;
  picture?: React.ReactNode;
  /** Where it is not shown. */
  className?: string;
} & ({ value: number; whole: number; largest?: undefined; bar?: undefined } | { value: number; whole?: undefined; largest: number; bar?: undefined } | { value?: undefined; whole?: undefined; largest?: undefined; bar: React.ReactNode })) {
  // Of the two, the longer one says how large they are: the other may be of any length.
  const longest = of && of.length - 3 > amount.length ? of.slice(3) : amount;
  const line = (
    <>
      <div className="flex min-h-8 flex-wrap items-center gap-x-3 py-1 desk:min-h-6">
        <span className="min-w-0 flex-1 basis-24 wrap-anywhere">
          {href ? (
            <Link href={href} scroll={stay ? false : undefined} aria-current={chosen ? "true" : undefined} className={`stretch ${chosen ? "outline-none" : ""}`}>
              {name}
              <LinkPending />
            </Link>
          ) : (
            name
          )}
          {beside}
          {meta ? <span className="block pb-1 text-meta text-muted">{meta}</span> : null}
        </span>
        <span className={`ml-auto flex shrink-0 items-center gap-1 font-semibold whitespace-nowrap ${of ? "max-w-full" : ""} ${amountSize(longest)}`}>
          {of ? (
            // The two amounts may take a line each, as may the words before the first; no amount is ever in two (`uncut`).
            <span className="min-w-0 text-right whitespace-normal">
              <span className={tone}>{amount}</span> <span className="font-normal whitespace-nowrap text-muted">{of}</span>
            </span>
          ) : (
            <span className={tone}>{amount}</span>
          )}
          {href ? <Icon name={chosen ? "close" : "right"} size={18} className="text-muted" /> : null}
        </span>
      </div>
      {bar ?? <Meter done={value} total={whole ?? largest} open={whole === undefined} />}
      {under ? <p className="pt-1 text-meta text-muted">{under}</p> : null}
    </>
  );
  return (
    <li className={`answers relative ${chosen ? here : "py-1.5 desk:py-1"} ${className}`}>
      {picture ? (
        <div className="flex items-center gap-3">
          <span className="shrink-0">{picture}</span>
          <div className="min-w-0 flex-1">{line}</div>
        </div>
      ) : (
        line
      )}
    </li>
  );
}
