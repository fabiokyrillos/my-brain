"use client";

import { useState } from "react";
import { button } from "@/components/button";
import { Notice } from "@/components/notice";
import { EXPORT, EXPORT_FILE } from "@/lib/export";

/**
 * The link to the file, which the browser saves by itself: the page stays, and cannot know when the file is there. One
 * that could not be made leads back here, `failed`, until it is asked for again.
 */
export function Download({ failed }: { failed: boolean }) {
  const [again, setAgain] = useState(false);
  const press = () => {
    if (!failed) return;
    setAgain(true);
    window.history.replaceState(null, "", EXPORT);
  };
  return (
    <>
      {failed && !again ? (
        <Notice kind="danger" role="alert">
          Não consegui montar o arquivo. Tente de novo.
        </Notice>
      ) : null}
      {/* Not a `Link`, which would ask for the file ahead. */}
      <a href={EXPORT_FILE} onClick={press} className={`${button.primary} self-start`}>
        Baixar agora
      </a>
    </>
  );
}
