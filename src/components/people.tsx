"use client";

import { createContext, useContext } from "react";

/** The names of the two of the house, in the order that they always have, for the pages where a letter stands for one of them. */
const Names = createContext<string[]>([]);
export const People = ({ names, children }: { names: string[]; children: React.ReactNode }) => <Names.Provider value={names}>{children}</Names.Provider>;

/** The colour of each, the same wherever their letter is: by that order, and never by who did more. */
const GROUNDS = ["bg-sun", "bg-place-2"];

/** The mark of a person: the first letter of their name, in their colour, and the name, or `said`, for a screen reader. Null: nobody is said to have done it. */
export function Initial({ name, said = name ?? "sem autor", className = "size-6.5 desk:size-6" }: { name: string | null; /** Null: what stands beside it says it. */ said?: string | null; className?: string }) {
  const ground = GROUNDS[useContext(Names).indexOf(name ?? "")] ?? "bg-well";
  return (
    <span className={`relative grid shrink-0 place-items-center rounded-full text-meta font-bold text-ink uppercase ${ground} ${className}`}>
      <span aria-hidden>{name ? [...name][0] : "?"}</span>
      {said === null ? null : <span className="sr-only normal-case">{said}</span>}
    </span>
  );
}
