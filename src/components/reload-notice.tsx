"use client";

import { button } from "./button";

/**
 * Shown when there is not even the frame of the app to show a failure in. A send can reach the server and save the message while the phone never gets the
 * answer (a dropped connection, a tab put in the background), so the person reloads before sending again.
 * There is deliberately no automatic retry: it could save the same message twice.
 */
export function ReloadNotice() {
  return (
    <main id="conteudo" className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col gap-6 px-(--gutter) pt-6 pb-(--bar)">
      <h1>A página não carregou</h1>
      <p>
        Não consegui abrir o app. Recarregue a página. Se você tinha acabado de salvar alguma coisa, veja se ela já está
        aqui antes de salvar de novo.
      </p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className={`${button.primary} self-start`}
      >
        Recarregar
      </button>
    </main>
  );
}
