"use client";

import { useEffect } from "react";
import { useScrolled } from "@/components/scrolled";

/** The heading of the day whose rows are passing, right under the top bar of a phone, has the edge that the bar has until then (`data-stuck`, in globals.css too). */
function mark() {
  let above = true;
  for (const head of [...document.querySelectorAll<HTMLElement>("[data-day]")].reverse()) {
    if (!head.checkVisibility()) continue;
    // From the last: the first one that is found at its place, or that is being pushed out of it, is the one that passes.
    const stuck = above && scrollY > 0 && head.getBoundingClientRect().top <= parseFloat(getComputedStyle(head).top) + 0.5;
    if (stuck) above = false;
    if (head.hasAttribute("data-stuck") !== stuck) head.toggleAttribute("data-stuck", stuck);
  }
}

/** Beside a list by day: marks the heading that stays, as the page moves and each time that the list is another one. */
export function Passing() {
  useScrolled(mark);
  useEffect(mark);
  return null;
}
