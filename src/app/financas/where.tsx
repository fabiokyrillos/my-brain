import Link from "next/link";
import { AmountRow, lineAmount } from "@/components/amount-row";
import { Block, Empty } from "@/components/block";
import { Fold } from "@/components/fold";
import { Icon } from "@/components/icons";
import { LinkPending } from "@/components/link-pending";
import { Meter } from "@/components/meter";
import { Unread } from "@/components/unread";
import { limitPieces, ratio } from "@/lib/chart";
import { type Category, type TotalRow, formatMoney, monthRange, periodState, shareText, sum } from "@/lib/finance";
import { houseToday } from "@/lib/house";
import { type Limit, type Where, inView, limitWords, whereItWent } from "@/lib/limits";
import { listHref } from "@/lib/money-views";
import { NO_LIMIT, SetLimits } from "./limits";

/** The rows that stand before the fold, with every other that passed its limit (`inView`). */
const FIRST = 5;

/** Where it and the chart beside it have this room it is a table; a phone never has. The table is the tighter one when the two stand side by side. */
const [ROWS, TABLE] = ["desk:@min-[34rem]/pair:hidden", "hidden desk:@min-[34rem]/pair:table"];

/**
 * "Para onde foi": each category of a month (`YYYY-MM`) with what was spent on it, against its limit when it has one.
 * `spent`: all that was spent; `limits`: null when they could not be read; `member`: may set them; `nothing`: the month has no transaction.
 */
export function WhereBlock({ byCategory, limits, month, categories, spent, member, nothing }: { byCategory: TotalRow[]; limits: Limit[] | null; month: string; categories: Category[]; spent: number; member: boolean; nothing: boolean }) {
  const period = monthRange(month);
  // The month that the database calls the current one.
  const state = periodState(period, houseToday());
  const all = whereItWent(byCategory, limits ?? [], spent, state);
  const largest = Math.max(...byCategory.map((c) => c.total), 0);
  const { seen, rest } = inView(all, FIRST);
  const restTotal = sum(rest.map((w) => w.total));
  const restShare = restTotal > 0 ? shareText(restTotal, spent) : null;
  const href = (w: Where) => listHref(period, { kind: "expense", category: categories.find((c) => c.kind === "expense" && c.name === w.name) });

  const line = (w: Where) => {
    const beside = w.share ? <span className="text-meta text-muted"> {w.share}</span> : null;
    if (!w.limit) return <AmountRow key={w.name} name={w.name} href={href(w)} amount={formatMoney(w.total)} beside={beside} bar={<Meter open pieces={[{ size: ratio(w.total, largest), look: "share" }]} />} />;
    const { amount, of, under } = limitWords(w.limit, state);
    return (
      <AmountRow
        key={w.name}
        name={w.name}
        href={href(w)}
        amount={amount}
        of={of}
        beside={beside}
        bar={<Meter {...limitPieces({ limit: w.limit.monthly_limit, spent: w.limit.spent, coming: w.limit.to_come })} />}
        under={<Against limit={w.limit}>{under}</Against>}
      />
    );
  };

  return (
    <Block title="Para onde foi" action={member && limits ? <SetLimits limits={limits} categories={categories} /> : null}>
      {limits ? null : <Unread safe="Eles estão guardados.">Não consegui ler os tetos agora.</Unread>}
      {byCategory.length > 0 ? null : !nothing ? <Empty>Nenhuma despesa neste mês. O que você lançar aparece aqui, somado por categoria.</Empty> : limits?.length === 0 ? <Empty>{NO_LIMIT}</Empty> : null}
      {all.length > 0 ? (
        <div className="@container/where">
          <div className={ROWS}>
            <ul>{seen.map(line)}</ul>
            {rest.length > 0 ? (
              <div className="group">
                <p className="flex min-h-control flex-wrap items-center gap-x-3 text-muted group-has-open:hidden">
                  <span className="flex-1 basis-24">
                    Outras {rest.length} categorias
                    {restShare ? <span className="text-meta text-muted"> {restShare}</span> : null}
                  </span>
                  <span className={`shrink-0 ${lineAmount}`}>{formatMoney(restTotal)}</span>
                </p>
                <Fold list rest label={`Ver as ${all.length} categorias`}>
                  <ul>{rest.map(line)}</ul>
                </Fold>
              </div>
            ) : null}
          </div>
          <table className={`w-full table-fixed text-left ${TABLE}`}>
            <thead>
              <tr className="border-b border-line text-label text-muted *:py-1.5 *:font-semibold">
                <th scope="col">Categoria</th>
                <th scope="col" className="w-23 text-right @min-[34rem]/where:w-34">
                  Compras
                </th>
                <th scope="col" className="w-16 pl-2 text-right @min-[34rem]/where:w-26 @min-[34rem]/where:pl-3">
                  Do total
                </th>
                <th scope="col" className="w-[33%] pl-3 @min-[34rem]/where:w-[36%] @min-[34rem]/where:pl-6">
                  Do teto
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {all.map((w) => {
                const words = w.limit ? limitWords(w.limit, state) : null;
                return (
                  <tr key={w.name} className="answers relative h-9 *:py-1">
                    <td className="wrap-anywhere">
                      <Link href={href(w)} className="stretch">
                        {w.name}
                        <LinkPending />
                      </Link>
                    </td>
                    <td className="text-right font-semibold whitespace-nowrap">{formatMoney(w.total)}</td>
                    <td className="pl-2 text-right text-meta text-muted @min-[34rem]/where:pl-3 @min-[34rem]/where:whitespace-nowrap">{w.share}</td>
                    <td className="pl-3 text-meta text-muted @min-[34rem]/where:pl-6">
                      {w.limit && words ? (
                        <>
                          <span className="block">{words.of}</span>
                          <Against limit={w.limit}>{words.under}</Against>
                        </>
                      ) : limits ? (
                        "sem teto"
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}
    </Block>
  );
}

/** What is left of a limit, or was passed. With large text it stops growing where an amount of nine figures would pass the end of the bar. */
const Against = ({ limit, children }: { limit: Limit; children: React.ReactNode }) => (
  <span className={`fit-meta/5.5 ${limit.over ? "text-warning" : ""}`}>
    {limit.over ? <Icon name="warning" size={14} stroke={2.4} className="mr-1 inline-block align-[-2px]" /> : null}
    {children}
  </span>
);
