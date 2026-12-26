"use client";

import Link from "next/link";
import { useContext } from "react";
import { button } from "./button";
import { IconButton } from "./icon-button";
import { Icon } from "./icons";
import { LinkPending } from "./link-pending";
import { InBar } from "./top-bar";
import { useWayBack } from "./trail";

/**
 * The way up from a page or a view. On a computer, words, named after where it leads. In the top bar of a phone, an icon
 * that goes back to the screen that this one was opened from, as it was left, and up when there is none. `stay`: the page
 * itself puts the scroll where it was.
 */
export function BackLink({ href, stay = false, className = "", children }: { href: string; stay?: boolean; className?: string; children: React.ReactNode }) {
  const from = useWayBack();
  if (!useContext(InBar)) {
    return (
      <Link href={href} scroll={stay ? false : undefined} className={`relative -ml-1.5 self-start max-lg:hidden ${button.text} ${className}`}>
        <Icon name="left" size={18} />
        {children}
        <LinkPending />
      </Link>
    );
  }
  // The way up may name a place in that same page.
  const to = from && href.split("#")[0] !== from.address ? from.address : href;
  const same = to.split("?")[0] === href.split("?")[0];
  return (
    <IconButton
      href={to}
      scroll={stay && same ? false : undefined}
      name="Voltar"
      icon="left"
      onClick={(e) => {
        if (!from?.direct || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        // One step back finds the page as far down as it was.
        e.preventDefault();
        history.back();
      }}
      className="-ml-3"
    />
  );
}
