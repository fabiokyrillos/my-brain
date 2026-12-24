import Link from "next/link";
import { pill } from "./button";
import { Icon } from "./icons";
import { LinkPending } from "./link-pending";

/** A filter in use: its words and an "x"; a press takes it away. `name`: what the control is called, "Tirar …"; `href`: the same page without it. */
export const FilterChip = ({ label, name, href }: { label: string; name: string; href: string }) => (
  <Link href={href} scroll={false} aria-label={name} className={`${pill(false)} max-w-full gap-2 rounded-[22px]! py-1.5 pr-3 wrap-anywhere`}>
    <span className="min-w-0">{label}</span>
    <Icon name="close" size={16} className="shrink-0" />
    <LinkPending />
  </Link>
);
