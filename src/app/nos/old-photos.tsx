"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ConfirmButton } from "@/components/confirm-button";
import { shrink } from "./shrink";
import { card, quiet } from "./styles";
import { oldPhotoBytes, oldPhotoOriginal, reduceOldPhoto, removeUnopened } from "./tip-actions";

/** "closed": an old address that did not open, neither from the browser nor from the server. */
type Outcome = "small" | "failed" | "closed";

async function original(id: string): Promise<Blob | "failed" | "closed" | "done"> {
  const from = await oldPhotoOriginal(id);
  if (from === "done") return "done";
  if (from.url) {
    const res = await fetch(from.url, { credentials: "omit", referrerPolicy: "no-referrer", cache: "no-store", signal: AbortSignal.timeout(120_000) }).catch(() => null);
    const blob = res?.ok ? await res.blob().catch(() => null) : null;
    if (blob) return blob;
  }
  if (!from.elsewhere) return "failed";
  // Refused to the browser (CORS), or gone: the server tries once.
  const bytes = await oldPhotoBytes(id);
  return bytes === "closed" ? "closed" : bytes === "large" ? "failed" : new Blob([bytes]);
}

async function reduce(id: string): Promise<Outcome> {
  try {
    const file = await original(id);
    if (file === "done") return "small";
    if (typeof file === "string") return file;
    const copies = await shrink(file);
    if (!copies) return "failed";
    const form = new FormData();
    form.set("id", id);
    form.set("photo", copies.photo, "foto.jpg");
    form.set("thumb", copies.thumb, "miniatura.jpg");
    return (await reduceOldPhoto(form)) ? "small" : "failed";
  } catch {
    return "failed";
  }
}

const photos = (n: number) => `${n} ${n === 1 ? "foto" : "fotos"}`;

/** The notice of the photos of the old app that are still large, and the run that makes them small. */
export function OldPhotos({ ids, weight }: { ids: string[]; weight: string }) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [run, setRun] = useState<{ total: number; results: Outcome[]; state: "going" | "stopping" | "over" } | null>(null);
  const [closed, setClosed] = useState<string[]>([]);
  const [removed, setRemoved] = useState<string | null>(null);
  const stop = useRef(false);
  useEffect(
    () => () => {
      stop.current = true; // the page was left
    },
    [],
  );

  async function start() {
    stop.current = false;
    setAsking(false);
    setClosed([]);
    setRemoved(null);
    setRun({ total: ids.length, results: [], state: "going" });
    const queue = [...ids];
    const worker = async () => {
      // Without a connection every photo left would fail: the run stops, and goes on when started again.
      for (let id = queue.shift(); id && !stop.current && navigator.onLine; id = queue.shift()) {
        const [photo, outcome] = [id, await reduce(id)];
        if (outcome === "closed") setClosed((c) => [...c, photo]);
        setRun((r) => r && { ...r, results: [...r.results, outcome] });
      }
    };
    await Promise.all([worker(), worker()]);
    setRun((r) => r && { ...r, state: "over" });
    if (navigator.onLine) router.refresh(); // offline, it would leave the page
  }

  if (ids.length === 0 && !run) return null;
  const going = run !== null && run.state !== "over";
  const small = run?.results.filter((o) => o === "small").length ?? 0;
  const failed = (run?.results.length ?? 0) - small;

  return (
    <section className={`${card} flex flex-col gap-2 border-amber-300 bg-amber-50 px-3 py-2 text-sm`}>
      {going ? (
        <>
          <p role="status">
            Reduzindo: {run.results.length} de {run.total}
          </p>
          <progress max={run.total} value={run.results.length} aria-label="Fotos já tratadas" className="w-full" />
          <p className="text-neutral-600">Deixe esta página aberta.</p>
          <button
            type="button"
            disabled={run.state === "stopping"}
            onClick={() => {
              stop.current = true;
              setRun({ ...run, state: "stopping" });
            }}
            className={`${quiet} self-start disabled:opacity-60`}
          >
            {run.state === "stopping" ? "Parando…" : "Parar"}
          </button>
        </>
      ) : (
        <>
          {run ? (
            <p role="status">
              {run.results.length < run.total ? `Parado em ${run.results.length} de ${run.total}. ` : ""}
              {photos(small)} {small === 1 ? "reduzida" : "reduzidas"}, {failed} {failed === 1 ? "falhou" : "falharam"}.
            </p>
          ) : null}
          {closed.length > 0 ? (
            <form
              className="flex flex-col items-start gap-2"
              action={async () => {
                const n = await removeUnopened(closed).catch(() => null);
                if (n === null) return setRemoved("Não consegui remover. Tente de novo.");
                setClosed([]);
                setRemoved(n === 1 ? "1 foto removida." : `${n} fotos removidas.`);
                router.refresh();
              }}
            >
              <p>
                {photos(closed.length)} {closed.length === 1 ? "não abriu: o endereço antigo não responde." : "não abriram: os endereços antigos não respondem."}
              </p>
              <ConfirmButton label="Remover as que não abriram" confirmLabel="Toque de novo para remover" />
            </form>
          ) : null}
          {removed ? <p role="status">{removed}</p> : null}
          {ids.length > 0 ? (
            <>
              <p>
                {ids.length === 1 ? "1 foto antiga ainda está" : `${ids.length} fotos antigas ainda estão`} no tamanho original ({weight}).
              </p>
              {asking ? (
                <>
                  <p>É melhor fazer isso no Wi-Fi, e pode levar vários minutos. Dá para parar e continuar depois. Começar agora?</p>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => void start()} className="rounded-md bg-neutral-900 px-3 py-1 text-white">
                      Começar
                    </button>
                    <button type="button" onClick={() => setAsking(false)} className={quiet}>
                      Agora não
                    </button>
                  </div>
                </>
              ) : (
                <button type="button" onClick={() => setAsking(true)} className={`${quiet} self-start`}>
                  Reduzir fotos antigas
                </button>
              )}
            </>
          ) : null}
        </>
      )}
    </section>
  );
}
