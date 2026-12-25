import Link from "next/link";
import { Icon, type IconName } from "./icons";
import { LinkPending } from "./link-pending";

/** A round button of the head of a root page, on a phone. `children`: what stands on it, a count. */
export function RoundLink({ href, name, icon, children }: { href: string; name: string; icon: IconName; children?: React.ReactNode }) {
  return (
    <Link href={href} aria-label={name} className="press relative grid size-11 place-items-center rounded-full raised">
      <Icon name={icon} />
      {children}
      <LinkPending />
    </Link>
  );
}

/** A page of another site: a round button with its name beside it. */
export function OutLink({ href, icon, children }: { href: string; icon: IconName; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="press inline-flex min-h-11 items-center gap-2 rounded-full pr-2 text-label">
      <span className="grid size-11 shrink-0 place-items-center rounded-full bg-sunken">
        <Icon name={icon} />
      </span>
      {children}
    </a>
  );
}
