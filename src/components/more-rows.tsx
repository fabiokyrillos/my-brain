"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { Rows } from "./block";
import { button } from "./button";

/** The lists of which all was asked for, for as long as the app is open: the way back from one of them finds it as it was. */
const opened = new Set<string>();

/** A list of which the `first` lines are seen, and the `rest` once it is asked for by its `more`: "Ver os 15". `id`: what it is remembered by. `force`: one of the rest is to be seen now. `turned`: told whether all of it is there. */
export function MoreRows({ id, label, first, rest, more, force = false, turned, lines = Rows }: { id: string; force?: boolean; turned?: (all: boolean) => void; label: string; first: React.ReactNode; rest: React.ReactNode[]; more: string; lines?: React.ComponentType<{ label?: string; children: React.ReactNode }> }) {
  const [all, setAll] = useState(() => opened.has(id));
  const [forced, setForced] = useState(false);
  if (forced !== force) {
    setForced(force);
    if (force) setAll(true);
  }
  const tell = useEffectEvent((all: boolean) => turned?.(all));
  useEffect(() => tell(all), [all]);
  const List = lines;
  return (
    <>
      <List label={label}>
        {first}
        {all ? rest : null}
      </List>
      {rest.length > 0 ? (
        <button
          type="button"
          aria-expanded={all}
          onClick={() => {
            if (all) opened.delete(id);
            else opened.add(id);
            setAll(!all);
          }}
          className={`self-start ${button.tonal}`}
        >
          {all ? "Ver menos" : more}
        </button>
      ) : null}
    </>
  );
}
