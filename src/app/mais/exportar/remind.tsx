"use client";

import Link from "next/link";
import { useRef, useTransition } from "react";
import { undoReminder } from "@/app/actions";
import { Block } from "@/components/block";
import { button } from "@/components/button";
import { OFFLINE, useSay } from "@/components/done-line";
import { Icon } from "@/components/icons";
import { useLeave } from "@/components/leave";
import { LinkPending } from "@/components/link-pending";
import { WorkButton } from "@/components/submit-button";
import { formOf } from "@/components/tick";
import { remindMonthly } from "./actions";

/** "Para não esquecer": one press makes the reminder. `has`: the member has it already. */
export function Remind({ has }: { has: boolean }) {
  return (
    <Block title="Para não esquecer">
      {has ? (
        <>
          <p>Você já tem esse lembrete.</p>
          <Link href="/lembretes" className={`relative self-start ${button.text}`}>
            Abrir Lembretes
            <Icon name="right" size={18} />
            <LinkPending />
          </Link>
        </>
      ) : (
        <>
          <p>Um lembrete no dia 1º de cada mês, às 9h, para você baixar de novo.</p>
          <Make />
        </>
      )}
    </Block>
  );
}

function Make() {
  const say = useSay();
  const [pending, start] = useTransition();
  const control = useRef<HTMLButtonElement>(null);
  const remember = useLeave(control);
  const press = () => {
    remember();
    say(null);
    start(async () => {
      const made = await remindMonthly().catch(() => ({ error: OFFLINE }));
      if ("error" in made) say(made);
      else if ("id" in made) say({ text: "Lembrete criado: todo dia 1º, às 9h.", undo: () => undoReminder(null, formOf({ id: made.id })) });
    });
  };
  return (
    <WorkButton ref={control} className="cursor-pointer self-start" pending={pending} onClick={press}>
      Lembrar todo mês
    </WorkButton>
  );
}
