"use client";

import { useId, useState } from "react";
import { inputClass } from "@/components/fields";
import { Notice } from "@/components/notice";
import { NO_AMOUNT } from "@/lib/finance";
import { readLimit } from "@/lib/limits";

/** The limit of one category, empty for none. What is no amount is refused here, under it, when the form is sent. */
export function LimitField({ id, name, value }: { id: string; name: string; value: string }) {
  const [wrong, setWrong] = useState(false);
  const why = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <input type="hidden" name="category_id" value={id} />
      <input type="hidden" name="was" value={value} />
      <label className="flex flex-wrap items-center gap-x-3 gap-y-1 text-label">
        <span className="min-w-0 flex-1 basis-28 wrap-anywhere">{name}</span>
        <span className="flex flex-1 basis-40 items-center gap-2">
          <span aria-hidden>R$</span>
          <input
            name="limit"
            inputMode="decimal"
            defaultValue={value}
            placeholder="0,00"
            autoComplete="off"
            aria-invalid={wrong}
            aria-describedby={wrong ? why : undefined}
            onInput={(e) => {
              const typed = e.currentTarget.value;
              e.currentTarget.setCustomValidity(typed.trim() && readLimit(typed) === null ? NO_AMOUNT : "");
              setWrong(false);
            }}
            onInvalid={(e) => {
              e.preventDefault();
              setWrong(true);
              if (e.currentTarget.form?.querySelector("input:invalid") === e.currentTarget) e.currentTarget.focus();
            }}
            className={inputClass}
          />
        </span>
      </label>
      {wrong ? (
        <div id={why}>
          <Notice kind="danger" role="alert">
            {NO_AMOUNT}
          </Notice>
        </div>
      ) : null}
    </div>
  );
}
