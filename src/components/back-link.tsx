import Link from "next/link";
import { button } from "./button";
import { Icon } from "./icons";
import { LinkPending } from "./link-pending";

/** The way up from a page or a view, named after where it leads. `stay`: the page itself puts the scroll where it was. */
export function BackLink({ href, stay = false, className = "", children }: { href: string; stay?: boolean; className?: string; children: React.ReactNode }) {
  return (
    <Link href={href} scroll={stay ? false : undefined} className={`relative -ml-1.5 self-start ${button.text} ${className}`}>
      <Icon name="left" size={18} />
      {children}
      <LinkPending />
    </Link>
  );
}
