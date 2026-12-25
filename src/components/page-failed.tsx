"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useTransition } from "react";
import { Notice } from "./notice";
import { layout, PageHead } from "./page-head";
import { WorkButton } from "./submit-button";

/** What Next gives to an `error.tsx`. */
export type Failure = { error: Error & { digest?: string }; reset: () => void; retry: () => void };

/**
 * A page that could not be read, from the `error.tsx` of its route: its own head and tabs, as while it was on its way
 * (`PageLoading`), what could not be read (`what`), and "Tentar de novo", which reads it again and sends nothing.
 */
export function PageFailed({ title = "", head, back, root, tabs, what, error, reset, retry }: Failure & { title?: string; head?: React.ReactNode; back?: React.ReactNode; root?: boolean; tabs?: React.ReactNode; what: string }) {
  const [pending, start] = useTransition();
  useEffect(() => console.error(error), [error]);
  // Next leaves a failure behind when the path changes; the tabs of one path change only what is after the "?".
  const address = `${usePathname()}?${useSearchParams()}`;
  const failed = useRef(address);
  useEffect(() => {
    if (failed.current === address) return;
    failed.current = address;
    reset();
  }, [address, reset]);

  return (
    <main id="conteudo" className={layout}>
      {head ?? <PageHead title={title} back={back} root={root} />}
      {tabs}
      <div className="flex flex-col items-start gap-3">
        <Notice kind="danger" role="alert">
          Não consegui ler {what}. Tente de novo.
        </Notice>
        {/* What fails in the browser has no digest: it may be a save whose answer was lost on the way. */}
        {error.digest ? null : <p className="text-muted">Se você tinha acabado de salvar alguma coisa, veja se ela já está aqui antes de salvar de novo.</p>}
        <WorkButton pending={pending} onClick={() => start(() => retry())}>
          Tentar de novo
        </WorkButton>
      </div>
    </main>
  );
}
