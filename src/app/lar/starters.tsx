"use client";

import { button } from "@/components/button";

/** Puts a word in the field that is the last line of the same list, and the person in it: nothing is saved before they say so. */
export function Starters({ words }: { words: string[] }) {
  const write = (from: HTMLElement, word: string) => {
    const field = from.closest("section")?.querySelector<HTMLInputElement>("input[name=name]");
    if (!field) return;
    field.value = word;
    field.focus();
  };
  return (
    <>
      <button type="button" onClick={(e) => write(e.currentTarget, "")} className={button.primary}>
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
