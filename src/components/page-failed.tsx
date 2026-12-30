"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useTransition } from "react";
import type { Act } from "./acts";
import { Lost } from "./lost";
import { layout, PageHead } from "./page-head";
import { dropScene } from "./scene";

/** What Next gives to an `error.tsx`. */
export type Failure = { error: Error & { digest?: string }; reset: () => void; retry: () => void };

/**
 * A page that could not be read, from the `error.tsx` of its route: its own head and tabs, as while it was on its way
 * (`PageLoading`), what did not come (`what`), what is safe (`safe`), and "Tentar de novo", which reads it again and sends nothing.
 */
export function PageFailed({ title = "", head, back, root, more, tabs, what, safe, error, reset, retry }: Failure & { title?: string; head?: React.ReactNode; back?: React.ReactNode; root?: boolean; more?: Act[]; tabs?: React.ReactNode; what: string; safe: string }) {
  const [pending, start] = useTransition();
  useEffect(() => console.error(error), [error]);
  // What failed is seen at once, with no scene over it.
  useLayoutEffect(dropScene, []);
  // Next leaves a failure behind when the path changes; the tabs of one path change only what is after the "?".
  const address = `${usePathname()}?${useSearchParams()}`;
  const failed = useRef(address);
  useEffect(() => {
    if (failed.current === address) return;
    failed.current = address;
    reset();
  }, [address, reset]);

  return (
    <main id="conteudo" tabIndex={-1} className={layout}>
      {head ?? <PageHead title={title} back={back} root={root} more={more} />}
      {tabs}
      <Lost what={what} pending={pending} onRetry={() => start(() => retry())}>
        {/* What fails in the browser has no digest: it may be a save whose answer was lost on the way. */}
        {error.digest ? safe : "Se você tinha acabado de salvar alguma coisa, veja se ela já está aqui antes de salvar de novo."}
      </Lost>
    </main>
  );
}
