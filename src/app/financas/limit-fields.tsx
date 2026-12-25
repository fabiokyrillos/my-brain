"use client";

import { useState } from "react";
import { Checked, lineClass } from "@/components/fields";
import { limitProblem } from "@/lib/limits";

/** A money field for each category, empty when it has no limit. What each said when the dialog was opened goes with it, so that only what was changed here is saved. */
export function LimitFields({ categories }: { categories: { id: string; name: string; limit: string }[] }) {
  const [opened] = useState(categories);
  return (
    <ul className="flex flex-col gap-2">
      {opened.map((c) => (
        <li key={c.id}>
          <Checked>
            <input type="hidden" name="category" value={c.id} />
            <input type="hidden" name="before" value={c.limit} />
            <label className="flex flex-wrap items-center gap-x-3 gap-y-1 text-label">
              <span className="min-w-0 flex-1 basis-32 wrap-anywhere">{c.name}</span>
              <span className="flex max-w-full grow basis-40 items-center gap-2 sm:grow-0">
                <span aria-hidden>R$</span>
                <input
                  name="limit"
                  inputMode="decimal"
                  defaultValue={c.limit}
                  placeholder="0,00"
                  autoComplete="off"
                  maxLength={20}
                  onInput={(e) => e.currentTarget.setCustomValidity(limitProblem(e.currentTarget.value) ?? "")}
                  className={lineClass}
                />
              </span>
            </label>
          </Checked>
        </li>
      ))}
    </ul>
  );
}
