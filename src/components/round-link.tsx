import Link from "next/link";
import { Icon, type IconName } from "./icons";
import { LinkPending } from "./link-pending";

/** A round button of the head of a root page, on a phone. `children`: what stands on it, a count. */
export function RoundLink({ href, name, icon, children }: { href: string; name: string; icon: IconName; children?: React.ReactNode }) {
  return (
    <Link href={href} aria-label={name} className="relative grid size-11 place-items-center rounded-full bg-surface">
      <Icon name={icon} />
      {children}
      <LinkPending />
    </Link>
  );
}
