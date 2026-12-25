"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { button } from "@/components/button";
import { LinkPending } from "@/components/link-pending";

type Way = { label: string; href: string } | null;

/** The ways to the pages around this one, at the foot of the list. The one pressed may have no page after it, and go: the keyboard's focus passes to the one that is left. */
export function Foot({ back, next }: { back: Way; next: Way }) {
  const box = useRef<HTMLElement>(null);
  const pressed = useRef(false);
  useEffect(() => {
    if (pressed.current && document.activeElement === document.body) box.current?.querySelector("a")?.focus({ preventScroll: true });
    pressed.current = false;
  }, [back?.href, next?.href]);
  const way = (to: Way) =>
    to ? (
      <Link href={to.href} onClick={() => (pressed.current = true)} className={`relative ${button.tonal}`}>
        {to.label}
        <LinkPending />
      </Link>
    ) : (
      <span />
    );
  return (
    <nav ref={box} aria-label="Páginas da lista" className="flex flex-wrap justify-between gap-x-4">
      {way(back)}
      {way(next)}
    </nav>
  );
}
