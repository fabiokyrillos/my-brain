import Link from "next/link";
import { AmountRow, lineAmount } from "@/components/amount-row";
import { Block, Empty } from "@/components/block";
import { Explained } from "@/components/explained";
import { Fold } from "@/components/fold";
import { Icon } from "@/components/icons";
import { LinkPending } from "@/components/link-pending";
import { Meter, USUAL_TICK } from "@/components/meter";
import { Unread } from "@/components/unread";
import { limitPieces, ratio, sharePieces } from "@/lib/chart";
import { type Category, type TotalRow, formatMoney, monthRange, periodState, shareText, sum } from "@/lib/finance";
import { houseToday } from "@/lib/house";
import { type Limit, type Usual, type Where, countingWords, inView, limitWords, overUsualWords, tickOf, usualMonthsWords, usualThen, whereItWent, whereScale } from "@/lib/limits";
import { listHref } from "@/lib/money-views";
import { type MapLine, type Row, GAP, HEIGHTS, TYPE, whereMap } from "@/lib/where-map";
import { NO_LIMIT, SetLimits } from "./limits";
import { MapOrList, OthersButton } from "./where-look";

/** The rows that stand before the fold, with every other that passed its limit (`inView`). */
const FIRST = 5;

/** Where it and the chart beside it have this room it is a table; a phone never has. The table is the tighter one when the two stand side by side. */
const [ROWS, TABLE] = ["desk:@min-[34rem]/pair:hidden", "hidden desk:@min-[34rem]/pair:table"];
/** What the column "Do teto" is given, by the room of the table, and what its words have of it (`--teto`). */
const TETO = "[--teto:calc(36cqw-0.5rem)] @min-[34rem]/where:[--teto:calc(36cqw-1.5rem)]";
/** The column of what is usual, where the table has room for five; where it has not, only a screen reader is told of it. */
const [USUAL, UNSEEN] = ["hidden pl-3 text-right @min-[38rem]/where:table-cell", "sr-only @min-[38rem]/where:hidden"];

/**
 * "Para onde foi": each category of a month (`YYYY-MM`) with what was spent on it, against its limit when it has one, and else beside what is usual for it.
 * As a map, each as large as its share, or as the list with the bars, the limits and what is usual (`inList`, kept on the device); its blocks are arranged by the room there is, and where a name or an amount would be cut in any arrangement only the list is there (src/lib/where-map.ts). `label`: how the month stands to others.
 * `spent`: all that was spent; `limits`, `usual`: null when they could not be read, and what is usual is of no month before it (`usualThen`); `member`: may set them; `nothing`: the month has no transaction.
 */
export function WhereBlock({ byCategory, limits, usual, month, categories, spent, member, nothing, inList, label }: { byCategory: TotalRow[]; limits: Limit[] | null; usual: Usual | null; month: string; categories: Category[]; spent: number; member: boolean; nothing: boolean; inList: boolean; label: React.ReactNode }) {
  const period = monthRange(month);
  // The month that the database calls the current one.
  const state = periodState(period, houseToday());
  // Without the limits nobody knows which categories have one, and so are not measured by what is usual.
  const all = whereItWent(byCategory, limits ?? [], spent, state, limits && usualThen(usual));
  const largest = whereScale(all);
  const ticks = all.some((w) => tickOf(w) !== null);
  const known = all.some((w) => w.usual !== null);
  const { seen, rest } = inView(all, FIRST);
  const restTotal = sum(rest.map((w) => w.total));
  const restShare = restTotal > 0 ? shareText(restTotal, spent) : null;
  const categoryOf = (w: { name: string }) => categories.find((c) => c.kind === "expense" && c.name === w.name);
  const href = (w: { name: string }) => listHref(period, { kind: "expense", category: categoryOf(w) });
  // What a month to come takes of a limit, or has of a category, is what is launched for it: the map is of what was spent in one that has begun, or is launched for one that has not.
  const map = whereMap(all.map((w): MapLine => ({ key: categoryOf(w)?.id ?? w.name, name: w.name, total: w.total, mark: w.limit?.over ? "teto" : overUsualWords(w, state) ? "costume" : null })));
  const drawn = (size: "phone" | "desk") => (map?.[size] ?? []).map(({ least, rows }) => ({ least, map: <Tiles rows={rows} height={HEIGHTS[size]} href={href} /> }));
  // The empty page says it already.
  if (nothing && limits && all.length === 0) return null;

  const line = (w: Where) => {
    const beside = w.share ? <span className="text-meta text-muted"> {w.share}</span> : null;
    if (!w.limit) {
      const [tick, over] = [tickOf(w), overUsualWords(w, state)];
      const counting = countingWords(w.coming, w.total);
      return (
        <AmountRow
          key={w.name}
          name={w.name}
          href={href(w)}
          amount={formatMoney(w.total)}
          beside={beside}
          bar={
            <>
              <Meter open pieces={sharePieces({ spent: w.total, coming: w.coming, largest })} usual={tick === null ? undefined : ratio(tick, largest)} />
              {tick === null ? null : <span className="sr-only">costume: {formatMoney(tick)}</span>}
            </>
          }
          under={over || counting ? <BesideUsual over={over} counting={counting} spent={w.total} /> : null}
        />
      );
    }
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
    <Block
      title="Para onde foi"
      action={
        spent === 0 ? null : (
          <p className="font-semibold whitespace-nowrap">
            <span className="sr-only">{state === "ahead" ? "Já lançado: " : "Gasto no mês: "}</span>
            {formatMoney(spent)}
          </p>
        )
      }
    >
      {limits ? null : <Unread safe="Eles estão guardados.">Não consegui ler os tetos agora.</Unread>}
      {byCategory.length > 0 || all.some((w) => w.coming !== 0) ? null : !nothing ? <Empty>Nenhuma despesa neste mês. O que você lançar aparece aqui, somado por categoria.</Empty> : limits?.length === 0 ? <Empty>{NO_LIMIT}</Empty> : null}
      <MapOrList
        inList={inList}
        maps={{ phone: drawn("phone"), desk: drawn("desk") }}
        label={label}
        controls={
          <>
            {usual && ticks ? (
              // On the narrowest phones it goes under the name, and not the control.
              <Explained why={usualMonthsWords(usual.usual_months)} className="max-[22.5rem]:order-last">
                {/* The table has no bars, and so no tick. */}
                <span aria-hidden data-swatch="usual" className={`mr-0.5 h-4 ${USUAL_TICK} ${ROWS}`} />
                costume
              </Explained>
            ) : null}
            {member && limits ? <SetLimits limits={limits} categories={categories} /> : null}
          </>
        }
      >
        {all.length > 0 ? (
          <div className="@container/pair">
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
            <table className={`w-full table-fixed text-left ${TABLE} ${TETO} ${known ? "@min-[38rem]/where:[--teto:calc(28cqw-1.5rem)]" : ""}`}>
              <thead>
                <tr className="border-b border-line text-label text-muted *:py-1.5 *:font-semibold">
                  <th scope="col">Categoria</th>
                  <th scope="col" className="w-23 text-right @min-[34rem]/where:w-34">
                    Compras
                  </th>
                  <th scope="col" className={`w-16 pl-2 text-right @min-[34rem]/where:w-26 @min-[34rem]/where:pl-3 ${known ? "@min-[38rem]/where:w-20" : ""}`}>
                    Do total
                  </th>
                  {known ? (
                    <th scope="col" className={`w-30 ${USUAL}`}>
                      Costume
                    </th>
                  ) : null}
                  <th scope="col" className={`w-[36%] pl-2 @min-[34rem]/where:pl-6 ${known ? "@min-[38rem]/where:w-[28%]" : ""}`}>
                    Do teto
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {all.map((w) => {
                  const words = w.limit ? limitWords(w.limit, state) : null;
                  const [tick, over] = [tickOf(w), overUsualWords(w, state)];
                  const counting = words ? words.counting : countingWords(w.coming, w.total);
                  return (
                    <tr key={w.name} className={`answers relative h-9 *:py-1 ${over || counting ? "*:align-baseline" : ""}`}>
                      <td className="wrap-anywhere">
                        <Link href={href(w)} className="stretch">
                          {w.name}
                          <LinkPending />
                        </Link>
                        {tick === null ? null : <span className={UNSEEN}> costume: {formatMoney(tick)}</span>}
                        {over || counting ? (
                          // What is said of the row at length: in one line, which goes on under the amount and the share.
                          <span className="block w-max max-w-[calc(100%+8.5rem)] text-meta">
                            <BesideUsual over={over} counting={counting} spent={w.total} />
                          </span>
                        ) : null}
                      </td>
                      <td className="text-right font-semibold whitespace-nowrap">{formatMoney(w.total)}</td>
                      <td className="pl-2 text-right text-meta text-muted @min-[34rem]/where:pl-3 @min-[34rem]/where:whitespace-nowrap">{w.share}</td>
                      {known ? (
                        <td className={`text-meta whitespace-nowrap text-muted ${USUAL}`}>
                          {w.usual === null ? (
                            <>
                              <span aria-hidden>—</span>
                              <span className="sr-only">sem costume</span>
                            </>
                          ) : (
                            formatMoney(w.usual)
                          )}
                        </td>
                      ) : null}
                      <td className="pl-2 text-meta text-muted @min-[34rem]/where:pl-6">
                        {w.limit && words ? (
                          <>
                            <span style={inTeto(words.of)} className="block">
                              {words.of}
                            </span>
                            <Against limit={w.limit} style={inTeto(words.left, w.limit.over)}>
                              {words.left}
                            </Against>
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
          </div>
        ) : null}
      </MapOrList>
    </Block>
  );
}

const TINTS = ["bg-well", "bg-place-1", "bg-place-2", "bg-place-3", "bg-place-4", "bg-place-5", "bg-place-6"];
/** The mark of a block, and all of it for a screen reader. */
const MARKS = {
  teto: { icon: "warning", tone: "text-danger", said: "passou do teto" },
  costume: { icon: "up", tone: "text-warning", said: "acima do costume" },
} as const;

/** One arrangement of the map: each block leads where its line does, and that of the others opens the list. All is drawn by the measures that say whether it fits. */
function Tiles({ rows, height, href }: { rows: Row[]; height: number; href: (of: { name: string }) => string }) {
  /** Where each stands, in parts of what the gaps leave. */
  const part = (share: number, gaps: number) => `calc((100% - ${gaps * GAP}rem) * ${share})`;
  const from = (shares: number[], gaps: number, i: number) => `calc((100% - ${gaps * GAP}rem) * ${shares.slice(0, i).reduce((a, b) => a + b, 0)} + ${i * GAP}rem)`;
  const highs = rows.map((r) => r.high);
  return (
    <ul style={{ height: `${height}rem` }} className="relative">
      {rows.flatMap((row, r) =>
        row.blocks.map((block, b) => {
          const type = TYPE[block.small ? "small" : "large"];
          const wides = row.blocks.map((one) => one.wide);
          const mark = block.mark && MARKS[block.mark];
          const words = (
            <>
              <span className="block font-semibold" style={{ fontSize: `${type.name}rem`, lineHeight: `${type.nameLine}rem` }}>
                {block.name}
              </span>
              <span className="block whitespace-nowrap" style={{ fontSize: `${type.amount}rem`, lineHeight: `${type.amountLine}rem` }}>
                <span className="sr-only">R$ </span>
                {block.amount}
              </span>
              {mark ? (
                // Its word is on a line of its own, out of sight, where there is room for the icon alone.
                <span className={`absolute flex h-4 flex-wrap justify-end gap-x-1 overflow-hidden leading-4 font-bold whitespace-nowrap ${mark.tone}`} style={{ fontSize: `${TYPE.mark.size}rem`, left: `${block.from}rem`, right: `${type.x}rem`, bottom: `${type.y}rem` }}>
                  <span className="grid h-4 items-center">
                    <Icon name={mark.icon} size={13} stroke={2.4} />
                  </span>
                  <span aria-hidden>{block.mark}</span>
                  <span className="sr-only">{mark.said}</span>
                </span>
              ) : null}
            </>
          );
          const look = { className: "stretch flex size-full flex-col items-start rounded-card text-left", style: { padding: `${type.y}rem ${type.x}rem` } };
          return (
            <li
              key={block.line?.key ?? "outras"}
              data-tile
              style={{ left: from(wides, wides.length - 1, b), width: part(block.wide, wides.length - 1), top: from(highs, highs.length - 1, r), height: part(row.high, highs.length - 1) }}
              className={`answers absolute rounded-card ${TINTS[block.tint]}`}
            >
              {block.line ? (
                <Link href={href(block.line)} {...look}>
                  {words}
                  <LinkPending />
                </Link>
              ) : (
                <OthersButton {...look}>{words}</OthersButton>
              )}
            </li>
          );
        }),
      )}
    </ul>
  );
}

/** What is said under the name of a category: how much it has `over` what is usual for it, then what is still to come, which that counts. */
const BesideUsual = ({ over, counting, spent }: { over: string | null; counting: string | null; spent: number }) => (
  <>
    {over ? (
      <span data-over-usual className="fit-meta/5.5 text-warning">
        <Icon name="up" size={14} stroke={2.4} className="mr-1 inline-block align-[-2px]" />
        {over}
      </span>
    ) : null}
    {counting ? (
      <span data-counting className="fit-meta/5.5 text-muted">
        {/* With nothing spent, what is to come is all that passed. */}
        {over ? (spent === 0 ? ": " : ", ") : ""}
        {counting}
      </span>
    ) : null}
  </>
);

/** The size of what stands in one line of the column "Do teto", down to 11 px, under which it takes a second line: no text of it is wider than 0.54 of its size for each letter. `mark`: with an icon before it. */
const inTeto = (text: string, mark = false) => ({ fontSize: `max(0.6875rem, min(var(--text-meta), (var(--teto) - ${mark ? 1.125 : 0}rem) / ${(text.length * 0.545).toFixed(2)}))` });

/** What is left of a limit, or was passed. With large text it stops growing where an amount of nine figures would pass the end of the bar; a `style` of its own says its size (`inTeto`). */
const Against = ({ limit, style, children }: { limit: Limit; style?: React.CSSProperties; children: React.ReactNode }) => (
  <span style={style} className={`${style ? "" : "fit-meta/5.5"} ${limit.over ? "text-warning" : ""}`}>
    {limit.over ? <Icon name="warning" size={14} stroke={2.4} className="mr-1 inline-block align-[-2px]" /> : null}
    {children}
  </span>
);
