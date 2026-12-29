"use client";

import { useRef, useState } from "react";
import { Block } from "@/components/block";
import { ButtonIcon, button } from "@/components/button";
import { Icon } from "@/components/icons";
import { Paper, type PaperWords } from "@/components/paper";
import { another } from "@/lib/moments";
import { Review } from "./review";

/** "Rever o ano": its button, and the papers of the year over the whole app. `papers`: from the oldest to the newest. */
export function ReviewYear({ year, papers }: { year: number; papers: PaperWords[] }) {
  const [open, setOpen] = useState(false);
  const review = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button ref={review} type="button" aria-haspopup="dialog" onClick={() => setOpen(true)} className={`w-full ${button.primary}`}>
        <ButtonIcon name="play" />
        Rever o ano
      </button>
      {open ? (
        <Review
          year={year}
          papers={papers}
          closed={() => {
            setOpen(false);
            review.current?.focus({ preventScroll: true });
          }}
        />
      ) : null}
    </>
  );
}

/**
 * "Para lembrar": one moment of the year on a large paper. `papers`: from the oldest to the newest. `first`: the one drawn
 * when the page was made; it stays until "Outro", or until it is deleted.
 */
export function Remember({ papers, first }: { papers: PaperWords[]; first: string }) {
  const [shown, setShown] = useState(first);
  const words = papers.find((p) => p.id === shown) ?? papers.find((p) => p.id === first) ?? papers[0];
  if (words.id !== shown) setShown(words.id);

  return (
    <Block
      cards
      title="Para lembrar"
      action={
        papers.length > 1 ? (
          <button type="button" onClick={() => setShown(another(papers.map((p) => p.id), words.id) ?? words.id)} className={button.tonal}>
            <Icon name="shuffle" size={18} />
            Outro
          </button>
        ) : null
      }
    >
      <div aria-live="polite" className="narrow:-mx-(--gutter) narrow:overflow-x-clip narrow:px-(--gutter)">
        <Paper size="large" words={words} />
      </div>
    </Block>
  );
}
