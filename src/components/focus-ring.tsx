"use client";

import { useEffect } from "react";

/**
 * The focus ring is for the keyboard. A browser also draws it on what the mouse or a finger pressed as soon as any key
 * goes down, a screenshot's included, and on what gets the focus back when a dialog is closed with the mouse. What takes
 * the focus after a press, or a file let go on the page, or before any key at all, is marked here, and `globals.css` leaves
 * its ring out until the focus moves on.
 */
export function FocusRing() {
  useEffect(() => {
    /** Null before anything was pressed: the first key then gives the ring to what has the focus. */
    let pressed: boolean | null = null;
    const press = () => void (pressed = true);
    const key = () => {
      if (pressed === null && document.activeElement instanceof HTMLElement) delete document.activeElement.dataset.pressed;
      pressed = false;
    };
    const enter = (e: FocusEvent) => {
      if (pressed !== false && e.target instanceof HTMLElement && !e.target.matches("input, select, textarea")) e.target.dataset.pressed = "";
    };
    const leave = (e: FocusEvent) => {
      if (e.target instanceof HTMLElement) delete e.target.dataset.pressed;
    };
    const parts = [["pointerdown", press], ["drop", press], ["keydown", key], ["focusin", enter], ["focusout", leave]] as [string, EventListener][];
    for (const [name, act] of parts) document.addEventListener(name, act, true);
    return () => {
      for (const [name, act] of parts) document.removeEventListener(name, act, true);
    };
  }, []);
  return null;
}
