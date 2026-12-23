"use client";

import { SendFiles } from "@/components/send-files";
import { type Copies, shrink } from "@/lib/shrink";

/** "Adicionar fotos": several at once, each made small here and sent alone by `send`, which answers with a problem or null. */
export function AddPhotos({ count, max, of, camera, send }: { count: number; max: number; of: string; camera?: boolean; send: (copies: Copies) => Promise<string | null> }) {
  return (
    <SendFiles
      label="Adicionar fotos"
      accept="image/*"
      one="Enviando a foto…"
      room={max - count}
      over={(left) => `São no máximo ${max} fotos por ${of}: ${left === 1 ? "1 ficou" : `${left} ficaram`} de fora.`}
      camera={camera}
      send={async (file) => {
        const copies = await shrink(file);
        if (!copies) return "unreadable";
        return send(copies).catch(() => "Uma foto não foi enviada. Confira a conexão e tente de novo.");
      }}
    />
  );
}
