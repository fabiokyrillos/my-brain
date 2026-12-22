"use client";

import { Notice } from "@/components/notice";
import { button } from "@/components/button";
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
    <div className="fixed inset-x-0 bottom-0 border-t border-line bg-white">
      <form ref={form} action={action} className="mx-auto flex max-w-md flex-col gap-1 px-4 py-2">
        {state.error ? (
          <Notice kind="danger" role="alert">
            {state.error}
          </Notice>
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
            className="min-w-0 flex-1 resize-none rounded-card border border-control px-3 py-2 text-body disabled:bg-surface"
          />
          <button
            type="submit"
            disabled={pending}
            className={`${button.primary} shrink-0`}
          >
            {pending ? "Pensando…" : "Enviar"}
          </button>
        </div>
      </form>
    </div>
  );
}
