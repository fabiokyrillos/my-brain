"use client";

import { useState, useTransition } from "react";
import { OFFLINE, useSay } from "@/components/done-line";
import { Notice } from "@/components/notice";
import { useSaved } from "@/components/saved";
import { Opener } from "@/components/sheet";
import { WorkButton } from "@/components/submit-button";
import { formOf } from "@/components/tick";
import { markJar } from "./actions";

const put = (id: string, inJar: boolean) => markJar(null, formOf({ id, in_jar: inJar ? "1" : "0" })).catch(() => OFFLINE);

function ToJar({ id }: { id: string }) {
  const [page, sheet] = [useSay(), useSaved()];
  const [busy, start] = useTransition();
  const [problem, setProblem] = useState<string | null>(null);
  const press = () =>
    start(async () => {
      const error = await put(id, true);
      if (error) return setProblem(error);
      (sheet ?? page)({ text: "Foi para o potinho.", undo: () => put(id, false), removed: true });
    });
  return (
    <>
      <WorkButton kind="secondary" pending={busy} onClick={press}>
        Pôr no potinho
      </WorkButton>
      {problem ? (
        <div className="order-last basis-full">
          <Notice kind="danger" role="alert">
            {problem}
          </Notice>
        </div>
      ) : null}
    </>
  );
}

/** What can be done to a paper on a phone, behind a "⋯" in its corner, so that the paper is only its words. `children`: what edits it. */
export const PaperMenu = ({ id, title, children }: { id: string; title: string; children: React.ReactNode }) => (
  <div className="absolute top-1 right-1 desk:hidden">
    <Opener menu look="more" label={`Mais: ${title}`} title={title}>
      <div className="flex flex-wrap gap-2">
        <ToJar id={id} />
        {children}
      </div>
    </Opener>
  </div>
);
