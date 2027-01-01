"use client";

import { useEffect } from "react";
import { SegmentPanels } from "@/components/tabs";
import { MONTHLY, PART } from "@/lib/recurring";
import { useHere } from "./here";

/** The two lists of a phone, one at a time. The address says which, so that what leads here opens the right one and the way back finds it as it was; one of before says it only with its "#todo-mes". */
export function InTwo({ plans, monthly }: { plans: React.ReactNode; monthly: React.ReactNode }) {
  const { params, to } = useHere();
  const said = params.has(PART);
  useEffect(() => {
    if (!said && location.hash === `#${MONTHLY}`) window.history.replaceState(null, "", `${to({ [PART]: MONTHLY })}#${MONTHLY}`);
    // Only as it is opened: a press on "Parcelas" leaves the hash out.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <SegmentPanels
        label="O que está comprometido"
        name={PART}
        panels={[
          { label: "Parcelas", value: "", content: plans },
          { label: "Todo mês", value: MONTHLY, content: monthly },
        ]}
      />
    </div>
  );
}
