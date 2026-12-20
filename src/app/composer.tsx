"use client";

import { useActionState, useEffect, useRef } from "react";
import { sendMessage, type SendState } from "./actions";

const initial: SendState = { error: null, sent: 0 };

export function Composer() {
  const [state, action, pending] = useActionState(sendMessage, initial);
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.sent > 0) form.current?.reset();
  }, [state.sent]);

  return (
    <div className="fixed inset-x-0 bottom-0 border-t border-neutral-200 bg-white">
      <form ref={form} action={action} className="mx-auto flex max-w-md flex-col gap-1 px-4 py-2">
        {state.error ? (
          <p role="alert" className="text-sm text-red-700">
            {state.error}
          </p>
        ) : null}
        <div className="flex items-end gap-2">
          <textarea
            name="text"
            rows={2}
            required
            placeholder="Conte algo ou pergunte"
            aria-label="Conte algo ou pergunte"
            disabled={pending}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) form.current?.requestSubmit();
            }}
            className="min-w-0 flex-1 resize-none rounded-lg border border-neutral-300 px-3 py-2 text-base disabled:bg-neutral-50"
          />
          <button
            type="submit"
            disabled={pending}
            className="shrink-0 rounded-lg bg-neutral-900 px-4 py-2 text-white disabled:opacity-60"
          >
            {pending ? "Pensando…" : "Enviar"}
          </button>
        </div>
      </form>
    </div>
  );
}
