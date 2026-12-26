"use client";

import { button } from "@/components/button";

/** Puts a word in the field that is the last line of the same list, or on a phone in that of the sheet of the pill, and the person in it: nothing is saved before they say so. */
export function Starters({ words }: { words: string[] }) {
  const write = (from: HTMLElement, word: string) => {
    const fill = (field?: HTMLInputElement | null) => {
      if (!field) return false;
      field.value = word;
      field.focus();
      return true;
    };
    const here = from.closest("section")?.querySelector<HTMLInputElement>("input[name=name]");
    if (here?.checkVisibility()) return fill(here);
    document.querySelector<HTMLElement>("[data-pill]")?.click();
    // The sheet comes with the next paint.
    let frames = 0;
    const wait = () => {
      if (!fill(document.querySelector<HTMLInputElement>("dialog[open] input[name=name]")) && frames++ < 30) requestAnimationFrame(wait);
    };
    requestAnimationFrame(wait);
  };
  return (
    <>
      <button type="button" onClick={(e) => write(e.currentTarget, "")} className={`${button.primary} max-lg:hidden`}>
        Adicionar item
      </button>
      {words.map((word) => (
        <button key={word} type="button" onClick={(e) => write(e.currentTarget, word)} className={button.tonal}>
          {word}
        </button>
      ))}
    </>
  );
}
