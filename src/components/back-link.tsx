"use client";

import Link from "next/link";
import { createContext, useContext } from "react";
import { IconButton } from "./icon-button";
import { Icon } from "./icons";
import { LinkPending } from "./link-pending";
import { useWayBack } from "./trail";

/** Which part of the frame draws the way back: the top bar of a phone (`over`: it stands on a photo; `passed`: that has gone up, and it keeps its place); that of a computer, its arrow; or a step of its trail. */
export const InBar = createContext<"phone" | "over" | "passed" | "arrow" | "step">("phone");

/** One link of the trail, and the mark after it. */
export const Step = ({ href, children }: { href: string; children: string }) => (
  <>
    <Link href={href} title={children} className="press relative min-w-0 max-w-48 shrink truncate rounded-tag py-1 text-label text-muted hover:underline">
      {children}
      <LinkPending />
    </Link>
    <Icon name="right" size={14} className="text-muted" />
  </>
);

/**
 * The way up from a page or a view, always at the left of the top bar. On a computer, an arrow named after where it leads;
 * `of`: that is a thing, which is a step of the trail too (the city of a tip). On a phone, an arrow that goes back to the
 * screen that this one was opened from, as it was left, and up when there is none. `stay`: the page itself puts the
 * scroll where it was. `origin`: a computer too goes back to the screen that this one was opened from, for a tool that is
 * opened from more than one place. `phone`: a computer has no need of it, where the rail leads there.
 */
export function BackLink({ href, stay = false, phone = false, of = false, origin = false, children }: { href: string; stay?: boolean; origin?: boolean; phone?: boolean; of?: boolean; children: string }) {
  const from = useWayBack();
  const bar = useContext(InBar);
  if (bar === "step") return of ? <Step href={href}>{children}</Step> : null;
  if (bar === "arrow" && !(origin && from)) return phone ? null : <IconButton href={href} scroll={stay ? false : undefined} name={children} title={children} icon="left" size={20} className="-ml-1.5" />;
  // The way up may name a place in that same page.
  const to = from && href.split("#")[0] !== from.address ? from.address : href;
  const same = to.split("?")[0] === href.split("?")[0];
  return (
    <IconButton
      href={to}
      scroll={stay && same ? false : undefined}
      look={bar === "over" ? "over" : "bare"}
      name="Voltar"
      icon="left"
      size={bar === "arrow" ? 20 : undefined}
      onClick={(e) => {
        if (!from?.direct || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        // One step back finds the page as far down as it was.
        e.preventDefault();
        history.back();
      }}
      className={bar === "arrow" ? "-ml-1.5" : bar === "over" || bar === "passed" ? "-ml-1" : "-ml-3"}
    />
  );
}
