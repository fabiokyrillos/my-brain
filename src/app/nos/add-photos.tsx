"use client";

import { Notice } from "@/components/notice";
import { button } from "@/components/button";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { type Copies, shrink } from "./shrink";

/**
 * "Adicionar fotos": several at once, each made small here and sent alone by `send`, which answers with a problem or
 * null. With `camera`, a second button opens the camera, which not every phone offers when several may be chosen.
 */
export function AddPhotos({ count, max, of, camera = false, send }: { count: number; max: number; of: string; camera?: boolean; send: (copies: Copies) => Promise<string | null> }) {
  const router = useRouter();
  const [sending, setSending] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const room = max - count;

  async function sendAll(files: File[]) {
    const chosen = files.slice(0, room);
    let unreadable = 0;
    const problems = new Set<string>();
    setNotice(null);
    for (const [i, file] of chosen.entries()) {
      setSending(chosen.length === 1 ? "Enviando a foto…" : `Enviando ${i + 1} de ${chosen.length}…`);
      const copies = await shrink(file);
      if (!copies) {
        unreadable++;
        continue;
      }
      const problem = await send(copies).catch(() => "Uma foto não foi enviada. Confira a conexão e tente de novo.");
      if (problem) problems.add(problem);
    }
    setSending(null);
    if (unreadable > 0) {
      problems.add(
        unreadable === 1
          ? "Este navegador não conseguiu ler uma foto (talvez no formato HEIC), e ela não foi enviada. Escolha em JPEG ou PNG."
          : `Este navegador não conseguiu ler ${unreadable} fotos (talvez no formato HEIC), e elas não foram enviadas. Escolha em JPEG ou PNG.`,
      );
    }
    if (files.length > room) problems.add(`São no máximo ${max} fotos por ${of}: ${files.length - room === 1 ? "1 ficou" : `${files.length - room} ficaram`} de fora.`);
    setNotice([...problems].join(" ") || null);
    router.refresh();
  }

  const source = (label: string, from: { multiple: true } | { capture: "environment" }) => (
    <label className={`${button.secondary} has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink ${sending ? "opacity-60" : "cursor-pointer"}`}>
      {label}
      <input
        type="file"
        accept="image/*"
        {...from}
        disabled={sending !== null}
        className="sr-only"
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = "";
          if (files.length > 0) void sendAll(files);
        }}
      />
    </label>
  );

  return (
    <>
      {room > 0 ? (
        <div className="flex flex-wrap gap-2">
          {source(sending ?? "Adicionar fotos", { multiple: true })}
          {camera && !sending ? source("Tirar foto", { capture: "environment" }) : null}
        </div>
      ) : null}
      {notice ? (
        <Notice kind="warning" role="status">
          {notice}
        </Notice>
      ) : null}
    </>
  );
}
