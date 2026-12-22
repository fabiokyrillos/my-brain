"use client";

import { useSearchParams } from "next/navigation";
import { useActionState, useEffect, useLayoutEffect, useRef } from "react";
import { Icon, Spinner } from "@/components/icons";
import { Notice } from "@/components/notice";
import { sendMessage, type SendState } from "./actions";

const initial: SendState & { typed: string } = { error: null, sent: 0, typed: "" };

/** The field that writes to the assistant. It grows with the text, up to five lines. */
export function Composer() {
  const [state, action, pending] = useActionState(
    async (previous: typeof initial, form: FormData) => ({ ...(await sendMessage(previous, form)), typed: String(form.get("text") ?? "") }),
    initial,
  );
  const form = useRef<HTMLFormElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);

  // "Pedir um lembrete", in Lembretes, leads here to write.
  const asked = useSearchParams().has("escrever");
  useEffect(() => {
    if (asked) field.current?.focus();
  }, [asked]);

  const fit = () => {
    if (!field.current) return;
    field.current.style.height = "auto";
    field.current.style.height = `${field.current.scrollHeight + 2}px`;
  };

  // React empties a form after its action: what was not saved goes back to the field.
  useLayoutEffect(() => {
    if (!state.error || !field.current) return;
    field.current.value = state.typed;
    fit();
  }, [state]);

  // After a send, and only then, the page goes to the answer: what the person wrote at the top, the answer under it.
  useEffect(() => {
    if (state.sent === 0) return;
    form.current?.reset();
    fit();
    [...document.querySelectorAll("[data-sent]")].at(-1)?.scrollIntoView();
    // On a phone the keyboard stays closed, so that the answer is in view.
    if (matchMedia("(pointer: fine)").matches) field.current?.focus({ preventScroll: true });
  }, [state.sent]);

  return (
    <form ref={form} action={action} data-composer className="flex flex-col gap-2">
      {state.error ? (
        <Notice kind="danger" role="alert">
          {state.error}
        </Notice>
      ) : null}
      <p role="status" className={pending ? "text-label text-muted" : "sr-only"}>
        {pending ? "Pensando…" : null}
      </p>
      <div className="flex items-end gap-2">
        <textarea
          ref={field}
          name="text"
          rows={1}
          required
          placeholder="Registre, pergunte ou peça…"
          aria-label="Mensagem para o assistente"
          disabled={pending}
          onInput={fit}
          onKeyDown={(e) => {
            if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
            // On a computer Enter sends, as the line under the field says; on a phone it breaks the line.
            const alone = !e.shiftKey && matchMedia("(width >= 64rem)").matches;
            if (!alone && !e.metaKey && !e.ctrlKey) return;
            e.preventDefault();
            form.current?.requestSubmit();
          }}
          className="max-h-34 min-h-12 min-w-0 flex-1 resize-none rounded-block border border-control bg-white px-4 py-3 placeholder:whitespace-nowrap disabled:bg-surface disabled:text-muted"
        />
        <button
          type="submit"
          aria-disabled={pending}
          aria-busy={pending}
          // The field keeps the focus while the button is pressed: the bar would come back under the finger.
          onMouseDown={(e) => e.preventDefault()}
          onClick={(e) => pending && e.preventDefault()}
          className="flex size-12 shrink-0 items-center justify-center gap-2 rounded-full bg-ink font-bold text-white aria-disabled:opacity-60 lg:w-auto lg:px-5"
        >
          <span className="text-accent">{pending ? <Spinner /> : <Icon name="up" stroke={2.6} />}</span>
          <span className="max-lg:sr-only">Enviar</span>
        </button>
      </div>
      <p className="text-meta text-muted max-lg:hidden">Enter envia. Shift + Enter quebra a linha.</p>
    </form>
  );
}
