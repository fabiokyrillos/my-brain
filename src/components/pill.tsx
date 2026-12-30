"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import type { Act } from "./acts";
import { Icon } from "./icons";
import { LinkPending } from "./link-pending";
import { useScrolled } from "./scrolled";

const look = "press group pointer-events-auto relative inline-flex min-h-field max-w-full min-w-12 items-center justify-center rounded-full bg-night px-3.5 text-left text-body leading-tight font-semibold text-on-night shadow-e2";
/** How far the page goes, one way or the other, before the pill answers. */
const STEP = 12;

/**
 * The one action of a screen of a phone that creates something: a pill at the right of the foot, above the bar. Its words
 * leave while the page goes down, and are back when it goes up; its name is always the same.
 */
export function Pill({ act }: { act: Act }) {
  const [small, setSmall] = useState(false);
  const last = useRef(0);
  useScrolled((y) => {
    // The end of a page that bounces is no way up.
    const at = Math.min(Math.max(y, 0), document.documentElement.scrollHeight - innerHeight);
    if (at < 24) setSmall(false);
    else if (Math.abs(at - last.current) < STEP) return;
    else setSmall(at > last.current);
    last.current = at;
  });
  const face = (
    <>
      <Icon name="plus" size={20} stroke={2.6} className="text-sun" />
      <span className="grid grid-cols-[1fr] transition-[grid-template-columns,opacity] duration-base ease-standard group-data-small:grid-cols-[0fr] group-data-small:opacity-0">
        <span className="min-w-0 overflow-hidden">
          <span className="block pr-1 pl-2 whitespace-nowrap @max-[15rem]:not-group-data-small:whitespace-normal">{act.short ?? act.label}</span>
        </span>
      </span>
    </>
  );
  const own = { "data-pill": "", "data-small": small ? "" : undefined, "aria-label": act.label, className: look };
  return act.href !== undefined ? (
    <Link href={act.href} scroll={act.scroll} {...act.mark} {...own}>
      {face}
      <LinkPending />
    </Link>
  ) : (
    <button type="button" aria-haspopup="dialog" onClick={(e) => act.show?.(e.currentTarget)} {...own}>
      {face}
    </button>
  );
}

/** Where it stands: right above what else is at the foot of the page, and never over it. */
export const pillRoom = "pointer-events-none flex justify-end px-(--gutter) pb-4 desk:hidden";
