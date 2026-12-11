"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/lib/preferences";

import { householdImportCopy } from "./copy";
import type { HouseholdImportState } from "./import-action";
import { MAX_IMPORT_BYTES } from "./template";

/**
 * Task 1.1 (ADR-209): sending a CSV file in Casa's template to Conversar.
 *
 * Its own form, apart from the composer's: sending a question can never send
 * the file, and choosing a file never sends a question. Closed by default, so
 * the field stays the one thing the screen asks. A file over the size the
 * server accepts is refused here, before it is sent, so the owner gets a
 * sentence instead of a failed request.
 */
export function HouseholdImportForm({
  action,
  conversationId,
  locale,
}: {
  action: (state: HouseholdImportState, formData: FormData) => Promise<HouseholdImportState>;
  conversationId?: string;
  locale: Locale;
}) {
  const copy = householdImportCopy[locale];
  const [state, submit, pending] = useActionState(action, { status: "idle" } as HouseholdImportState);
  const [tooBig, setTooBig] = useState(false);
  const [chosen, setChosen] = useState(false);

  return (
    <details className="household-import">
      <summary>{copy.form.open}</summary>
      <form action={submit} className="household-import-form">
        <input name="locale" type="hidden" value={locale} />
        {conversationId ? <input name="conversationId" type="hidden" value={conversationId} /> : null}
        <label>
          <span>{copy.form.label}</span>
          <input
            accept=".csv,text/csv"
            name="file"
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              setChosen(Boolean(file));
              setTooBig(Boolean(file && file.size > MAX_IMPORT_BYTES));
            }}
            required
            type="file"
          />
        </label>
        <p className="household-import-hint">{copy.form.hint}</p>
        <Button disabled={pending || tooBig || !chosen} loading={pending} size="sm" type="submit" variant="secondary">
          {pending ? copy.form.reading : copy.form.submit}
        </Button>
        {tooBig ? <p role="alert">{copy.form.tooBig}</p> : null}
        {!tooBig && state.status === "error" ? <p role="alert">{copy.errors[state.reason]}</p> : null}
      </form>
    </details>
  );
}
