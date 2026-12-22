import Link from "next/link";
import { button } from "./button";
import { Icon } from "./icons";
import { LinkPending } from "./link-pending";

/** The way up from a page or a view, named after where it leads. */
export function BackLink({ href, className = "", children }: { href: string; className?: string; children: React.ReactNode }) {
  return (
    <Link href={href} className={`relative -ml-1.5 self-start ${button.text} ${className}`}>
      <Icon name="left" size={18} />
      {children}
      <LinkPending />
    </Link>
  );
}
