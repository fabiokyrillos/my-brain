import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import type { SupabaseClient } from "@supabase/supabase-js";
import { CALENDAR } from "@/lib/calendar";
import { EXPORT } from "@/lib/export";
import { lastInvoice, monthLabel, readCompleteUntil } from "@/lib/finance";
import { isMember, requireSession } from "@/lib/session";
import { TIDY, countWords } from "@/lib/tidy";
import { todayLocal } from "@/lib/time";
import { signOut } from "../actions";
import { CompleteUntil } from "../financas/complete-until";
import { BackLink } from "@/components/back-link";
import { Icon, type IconName } from "@/components/icons";
import { LinkPending } from "@/components/link-pending";
import { Page, PageHead } from "@/components/page";
import { SubmitButton } from "@/components/submit-button";
import { Unread } from "@/components/unread";
import { VersionLink } from "@/components/version";

export const metadata: Metadata = { title: "Conta · My Brain" };

/** The member's account, and what the bar of a phone has no room for. On a computer the rail leads here too. */
export default async function MorePage() {
  const { supabase: db, displayName, timezone } = await requireSession();
  // Not waited for: the page is there before the count is.
  const tidy = tidyWords(db);
  const [member, { count, error }, until, invoice] = await Promise.all([
    isMember(),
    db.from("reminders").select("id", { count: "exact", head: true }).is("done_at", null),
    readCompleteUntil(db),
    lastInvoice(db),
  ]);
  const open = error ? "não consegui contar" : count === 0 ? "nenhum em aberto" : `${count} em aberto`;

  return (
    <Page>
      <PageHead title={displayName} back={<BackLink href="/">Hoje</BackLink>} />
      <section className="rounded-card raised px-4 py-2">
        <ul className="divide-y divide-line">
          <Go href="/registros" icon="entries" title="Registros" />
          <Go href="/lembretes" icon="clock" title="Lembretes" meta={open} />
          {!member ? null : <Go href={CALENDAR} icon="calendar" title="Calendário" />}
        </ul>
      </section>
      <section className="rounded-card raised p-4 pb-2">
        <h2>Atalhos</h2>
        <ul className="mt-2 divide-y divide-line">
          <Go href="/financas/importar" icon="file" title="Importar fatura" />
          <li className={`answers ${line}`}>
            {until === null ? (
              <div className="flex-1 py-2">
                <Unread>Não consegui ler até que mês os registros estão completos. Tente de novo.</Unread>
              </div>
            ) : (
              <Words icon="calendar" meta={`até ${monthLabel(until.slice(0, 7))}`}>
                <CompleteUntil look="line" until={until} today={todayLocal(timezone)} invoice={invoice}>
                  Registros completos
                </CompleteUntil>
              </Words>
            )}
          </li>
          {!member ? null : <Go href={TIDY} icon="check" title="Para arrumar" meta={<Later words={tidy} />} />}
          <Go href="/mais/subcategorias" icon="list" title="Subcategorias" />
          <Go href="/nos?ver=viagens&lista=cidades" icon="city" title="Cidades e dicas" />
          <Go href="/nos?ver=lugares&lista=mapa" icon="pin" title="Mapa de lugares" />
          {!member ? null : <Go href={EXPORT} icon="copy" title="Exportar meus dados" />}
        </ul>
      </section>
      <form action={signOut}>
        <SubmitButton waiting="Saindo…">Sair</SubmitButton>
      </form>
      <VersionLink className="self-start lg:hidden" />
    </Page>
  );
}

/** What "Para arrumar" says under its name, or that it could not be counted. */
async function tidyWords(db: SupabaseClient) {
  const { data, error } = await db.rpc("finance_tidy_count");
  return error ? "não consegui contar" : countWords(data);
}

/** Words that come in after the page. Their line is there from the start, and stays when there are none, so that nothing moves. */
const Later = ({ words }: { words: Promise<string> }) => (
  <Suspense fallback={BLANK}>
    <Arrived words={words} />
  </Suspense>
);
const Arrived = async ({ words }: { words: Promise<string> }) => (await words) || BLANK;
const BLANK = "\u00a0";

const line = "relative flex min-h-13 items-center gap-3 py-1";

/** What a row of this page says: its icon, its name, which the whole row answers for, and a detail under it. */
function Words({ icon, meta, children }: { icon: IconName; meta?: React.ReactNode; children: React.ReactNode }) {
  return (
    <>
      {/* With large text a long word goes under the icon, where the line is whole; one longer than that line breaks, and none goes under the arrow. */}
      <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3">
        <Icon name={icon} />
        <span className="flex max-w-full min-w-0 grow basis-[min-content] flex-col wrap-break-word">
          {children}
          {meta ? <span className="text-meta text-muted">{meta}</span> : null}
        </span>
      </span>
      <Icon name="right" size={18} className="text-muted" />
    </>
  );
}

function Go({ href, icon, title, meta }: { href: string; icon: IconName; title: string; meta?: React.ReactNode }) {
  return (
    <li>
      <Link href={href} className={`press ${line}`}>
        <Words icon={icon} meta={meta}>
          {title}
        </Words>
        <LinkPending />
      </Link>
    </li>
  );
}
