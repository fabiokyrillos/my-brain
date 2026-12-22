import Link from "next/link";
import { LinkPending } from "./link-pending";

/** A list of things known by their picture: one column on a phone, two or three where the page has the room. */
export function Cards({ children }: { children: React.ReactNode }) {
  return <ul className="grid gap-3 @min-[46rem]/page:grid-cols-2 @min-[63rem]/page:grid-cols-3">{children}</ul>;
}

/** One of them, a link as a whole: the picture (88 px) at the left, the name, and a line of facts for each of `lines`. */
export function Card({ href, picture, title, lines, badge }: { href: string; picture: React.ReactNode; title: string; lines: (string | null | undefined | false)[]; badge?: React.ReactNode }) {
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
        {badge}
      </div>
    </li>
  );
}
