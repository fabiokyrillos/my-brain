"use client";

import { useRef, useState } from "react";
import { Block } from "@/components/block";
import { ButtonIcon, button } from "@/components/button";
import { Icon } from "@/components/icons";
import { Paper, type PaperWords } from "@/components/paper";
import { another } from "@/lib/moments";
import { Review } from "./review";

/**
 * "Para lembrar": one moment of the year on a large paper, and the way to all of them. `papers`: from the oldest to the
 * newest. `first`: the one drawn when the page was made; it stays until "Outro", or until it is deleted.
 */
export function Remember({ year, papers, first }: { year: number; papers: PaperWords[]; first: string }) {
  const [shown, setShown] = useState(first);
  const [reviewing, setReviewing] = useState(false);
  const review = useRef<HTMLButtonElement>(null);
  const words = papers.find((p) => p.id === shown) ?? papers.find((p) => p.id === first) ?? papers[0];
  if (words.id !== shown) setShown(words.id);

  return (
    <Block plain title="Para lembrar" count="um momento, ao acaso">
      <div aria-live="polite" className="narrow:-mx-(--gutter) narrow:overflow-x-clip narrow:px-(--gutter)">
        <Paper size="large" words={words} />
      </div>
      <div className="flex flex-wrap gap-3 pt-2 *:flex-1">
        {papers.length > 1 ? (
          <button type="button" onClick={() => setShown(another(papers.map((p) => p.id), words.id) ?? words.id)} className={`cursor-pointer ${button.secondary}`}>
            <Icon name="shuffle" size={20} />
            Outro
          </button>
        ) : null}
        <button ref={review} type="button" aria-haspopup="dialog" onClick={() => setReviewing(true)} className={`cursor-pointer ${button.primary}`}>
          <ButtonIcon name="play" />
          Rever o ano
        </button>
      </div>
      {reviewing ? (
        <Review
          year={year}
          papers={papers}
          closed={() => {
            setReviewing(false);
            review.current?.focus({ preventScroll: true });
          }}
        />
      ) : null}
    </Block>
  );
}
