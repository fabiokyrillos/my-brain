"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { button } from "@/components/button";
import { counted } from "@/lib/text";
import { photoToShrink, sendThumb } from "./actions";
import { download, shrink } from "@/lib/shrink";

/** Makes the small copy of one photo here, then sends it. False when the photo still has none. */
async function make(id: string) {
  try {
    const from = await photoToShrink(id);
    if (from === "done") return true;
    const photo = from.url && (await download(from.url));
    const copies = photo && (await shrink(photo));
    if (!copies) return false;
    const form = new FormData();
    form.set("id", id);
    form.set("thumb", copies.thumb, "miniatura.jpg");
    return await sendThumb(form);
  } catch {
    return false;
  }
}

/** The line at the end of the places while a photo has no thumbnail: a press makes them, two at a time. */
export function Thumbnails({ ids }: { ids: string[] }) {
  const router = useRouter();
  const [left, setLeft] = useState<number | null>(null);
  const [failed, setFailed] = useState(0);
  const stop = useRef(false);
  useEffect(() => {
    stop.current = false;
    return () => {
      stop.current = true; // the page was left
    };
  }, []);

  async function start() {
    const queue = [...ids];
    let missed = 0;
    setFailed(0);
    setLeft(ids.length);
    const worker = async () => {
      for (let id = queue.shift(); id && !stop.current && navigator.onLine; id = queue.shift()) {
        if (!(await make(id))) missed++;
        setLeft((n) => (n ?? 1) - 1);
      }
    };
    await Promise.all([worker(), worker()]);
    setFailed(missed);
    setLeft(null);
    if (navigator.onLine && !stop.current) router.refresh(); // offline, it would leave the page
  }

  if (left === null && ids.length === 0) return null;
  return (
    <div className="flex min-h-11 flex-wrap items-center gap-x-4 text-meta text-muted">
      <p role="status" className="empty:hidden">
        {left !== null ? `Criando miniaturas: ${left === 1 ? "falta 1" : `faltam ${left}`}. Deixe esta página aberta.` : failed > 0 ? `${counted(failed, "foto não deu", "fotos não deram")} certo. Tente de novo.` : null}
      </p>
      {left === null ? (
        <button type="button" onClick={() => void start()} className={`cursor-pointer ${button.text}`}>
          Criar miniaturas ({ids.length})
        </button>
      ) : null}
    </div>
  );
}
