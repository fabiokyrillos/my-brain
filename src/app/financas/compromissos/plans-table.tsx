"use client";

import Link from "next/link";
import { Block, Empty } from "@/components/block";
import { button } from "@/components/button";
import { DeleteForm } from "@/components/delete-form";
import { bodyLook, cell, headLook, quiet, tableLook } from "@/components/list-table";
import { Opener } from "@/components/sheet";
import { SortHead } from "@/components/sort-head";
import { PLANS_BY, type PlanHead, paidShort, planHead, readPlanSort, sortPlans } from "@/lib/commitments";
import { type Plan, formatMoney, monthLabel, paidOf } from "@/lib/finance";
import { shortMonth } from "@/lib/time";
import { deletePlan } from "../actions";
import { FirstLaunch } from "../nothing";
import { useHere } from "./here";

const HEADS: [PlanHead, string][] = [
  ["Compra", "w-full max-w-0"],
  ["Pagas", ""],
  ["Última", ""],
  ["Falta", "text-right"],
  ["Parcela", "text-right"],
];

/** "Compras parceladas" on a computer: every purchase in one line, in the order of the head that was pressed. `ahead`: what all the instalments to come add up to, and the last month that has one; null when it could not be read, and `none` when there is none. */
export function PlansTable({ every, ahead }: { every: Plan[]; ahead: { total: number; last: string } | "none" | null }) {
  const { params, to } = useHere();
  const [all, order] = [params.get("todas") === "1", readPlanSort(params.get(PLANS_BY))];
  const rows = sortPlans(all ? every : every.filter((p) => p.remaining > 0), order);
  const other = to({ todas: all ? "" : "1" });
  return (
    <Block
      title="Compras parceladas"
      figure={ahead && ahead !== "none" ? formatMoney(ahead.total) : null}
      under={ahead === null ? "Não consegui somar as parcelas dos próximos meses." : ahead === "none" ? null : `ao todo, até ${monthLabel(ahead.last)}`}
      action={
        every.length > 0 ? (
          <Link
            href={other}
            prefetch={false}
            className={button.tonal}
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
              e.preventDefault();
              window.history.pushState(null, "", other);
            }}
          >
            {all ? "Só em aberto" : "Ver encerradas"}
          </Link>
        ) : null
      }
    >
      {rows.length === 0 ? (
        <Empty title="Nenhum parcelamento em aberto." action={<FirstLaunch label="Lançar uma compra" />}>
          Uma compra no cartão marcada como “Parcelado” fica aqui, com quantas parcelas faltam.
        </Empty>
      ) : (
        <table className={tableLook}>
          <thead>
            <tr>
              {HEADS.map(([name, look]) => {
                const { next, ...says } = planHead(name, order);
                return <SortHead key={name} label={name} {...says} press={() => window.history.replaceState(null, "", to({ [PLANS_BY]: next === "termina" ? "" : next }))} end={look === "text-right"} className={`${cell} ${headLook.alone} ${look}`} />;
              })}
              <th scope="col" className={`w-9 ${headLook.alone}`}>
                <span className="sr-only">Mais opções</span>
              </th>
            </tr>
          </thead>
          <tbody className={bodyLook}>
            {rows.map((p) => (
              <PlanLine key={p.plan_id} p={p} />
            ))}
          </tbody>
        </table>
      )}
    </Block>
  );
}

function PlanLine({ p }: { p: Plan }) {
  const over = p.remaining === 0;
  const [last, count] = [p.last_on.slice(0, 7), p.paid + p.remaining];
  const left = `faltam ${p.remaining}`;
  return (
    <tr data-plan={p.plan_id} className={`h-9 ${over ? "text-muted" : ""}`}>
      <td className={`${cell} w-full max-w-0`}>
        <span title={p.description} className="block truncate font-semibold">
          {p.description}
        </span>
      </td>
      <td title={paidOf(p)} className={`${cell} whitespace-nowrap text-muted`}>
        {paidShort(p)}
        {p.total_is_known ? <span className="sr-only"> pagas</span> : null}
      </td>
      <td title={`última em ${monthLabel(last)}`} className={`${cell} whitespace-nowrap text-muted`}>
        {shortMonth(p.last_on)}
      </td>
      <td title={over ? undefined : left} className={`${cell} text-right whitespace-nowrap`}>
        {over ? (
          <span className={quiet}>encerrada</span>
        ) : (
          <>
            {formatMoney(p.remaining_amount)}
            <span className="sr-only">, {left}</span>
          </>
        )}
      </td>
      <td className={`${cell} text-right font-semibold whitespace-nowrap`}>
        {formatMoney(p.installment_amount)}
        <span className="sr-only">/mês</span>
      </td>
      <td className="p-0 text-right">
        <Opener menu look="more" label={`Mais opções: ${p.description}`} title={p.description}>
          <DeleteForm action={deletePlan} id={p.plan_id} label="Apagar parcelamento" also={`Apaga ${count} ${count === 1 ? "parcela" : "parcelas"}.`} said="Parcelamento apagado." />
        </Opener>
      </td>
    </tr>
  );
}
