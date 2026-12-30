"use client";

import { Notice } from "@/components/notice";
import { SendFiles, type Sent, useSending } from "@/components/send-files";
import { type Copies, shrink } from "@/lib/shrink";
import { overWords } from "@/lib/tip-form";

type Send = (copies: Copies) => Promise<string | null>;

/** One photo, made small here and sent by `send`, which answers with a problem or null. */
const sendSmall = async (file: File, send: Send): Promise<Sent> => {
  const copies = await shrink(file);
  if (!copies) return "unreadable";
  return send(copies).catch(() => "Uma foto não foi enviada. Confira a conexão e tente de novo.");
};

/** The same as `AddPhotos` for controls that the page places by itself: `choose`, what one of them is by its name, `notice`, what went wrong, whether there is `room` for more, and whether some are on their way (`busy`). */
export function useAddPhotos({ count, max, of, send }: { count: number; max: number; of: string; send: Send }) {
  const { sending, notice, sendAll } = useSending({ one: "Enviando a foto…", room: max - count, over: (left) => overWords(left, max, of), send: (file) => sendSmall(file, send) });
  return {
    room: max > count,
    busy: sending !== null,
    choose: (label: string) => ({ label: sending ?? label, accept: "image/*", disabled: sending !== null, chosen: (files: File[]) => void sendAll(files) }),
    notice: notice ? (
      <Notice kind="warning" role="status">
        {notice}
      </Notice>
    ) : null,
  };
}

/** "Adicionar fotos": several at once, each made small here and sent alone by `send`, which answers with a problem or null. */
export function AddPhotos({ count, max, of, camera, square, send }: { /** As in `SendFiles`. */ square?: string; count: number; max: number; of: string; camera?: boolean; send: Send }) {
  return (
    <SendFiles
      label="Adicionar fotos"
      accept="image/*"
      one="Enviando a foto…"
      room={max - count}
      over={(left) => overWords(left, max, of)}
      camera={camera}
      square={square}
      send={(file) => sendSmall(file, send)}
    />
  );
}
