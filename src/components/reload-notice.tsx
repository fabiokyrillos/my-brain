"use client";

/**
 * Shown by the error boundaries. A send can reach the server and save the message while the phone never gets the
 * answer (a dropped connection, a tab put in the background), so the person reloads before sending again.
 * There is deliberately no automatic retry: it could save the same message twice.
 */
export function ReloadNotice() {
  return (
    <main className="mx-auto flex max-w-md flex-col gap-4 px-4 py-16">
      <h1 className="text-2xl font-semibold">A página não carregou</h1>
      <p>
        Se você tinha acabado de enviar uma mensagem, ela pode já ter sido guardada. Recarregue a página para ver antes
        de enviar de novo.
      </p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="self-start rounded-lg bg-neutral-900 px-4 py-2 text-white"
      >
        Recarregar
      </button>
    </main>
  );
}
