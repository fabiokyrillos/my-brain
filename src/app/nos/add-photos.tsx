"use client";

import { SendFiles } from "@/components/send-files";
import { type Copies, shrink } from "@/lib/shrink";
import { overWords } from "@/lib/tip-form";

/** "Adicionar fotos": several at once, each made small here and sent alone by `send`, which answers with a problem or null. */
export function AddPhotos({ count, max, of, camera, square, send }: { /** As in `SendFiles`. */ square?: string; count: number; max: number; of: string; camera?: boolean; send: (copies: Copies) => Promise<string | null> }) {
  return (
    <SendFiles
      label="Adicionar fotos"
      accept="image/*"
      one="Enviando a foto…"
      room={max - count}
      over={(left) => overWords(left, max, of)}
      camera={camera}
      square={square}
      send={async (file) => {
        const copies = await shrink(file);
        if (!copies) return "unreadable";
        return send(copies).catch(() => "Uma foto não foi enviada. Confira a conexão e tente de novo.");
      }}
    />
  );
}
