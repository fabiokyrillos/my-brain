import type { Metadata } from "next";
import Link from "next/link";
import { CALENDAR } from "@/lib/calendar";
import { EXPORT } from "@/lib/export";
import { readMembers } from "@/lib/house";
import { isMember, requireSession } from "@/lib/session";
import { signOut } from "../actions";
import { BackLink } from "@/components/back-link";
import { Row, Rows } from "@/components/block";
import { Icon, type IconName } from "@/components/icons";
import { LinkPending } from "@/components/link-pending";
import { Page, PageHead } from "@/components/page";
import { SubmitButton } from "@/components/submit-button";
import { Surface } from "@/components/surface";
import { NewsBadge } from "@/components/version";

export const metadata: Metadata = { title: "Conta · My Brain" };

/** The account of the member, and on a phone the two areas that its bar has no room for. What is of another area is in it. */
export default async function AccountPage() {
  const { supabase: db, userId, displayName } = await requireSession();
  const [member, members, { count, error }] = await Promise.all([isMember(), readMembers(db), db.from("reminders").select("id", { count: "exact", head: true }).is("done_at", null)]);
  const others = member ? members.filter((m) => m.id !== userId).map((m) => m.display_name) : [];

  return (
    <Page>
      <PageHead title="Conta" back={<BackLink href="/">Hoje</BackLink>} />
      <div className="flex items-center gap-3">
        <span aria-hidden className="grid size-14 shrink-0 place-items-center rounded-full bg-sun font-display text-title-1 font-extrabold text-ink">
          {displayName.trim().charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0 wrap-anywhere">
          <h2 className="text-title-2">{displayName}</h2>
          {others.length > 0 ? <p className="text-meta text-muted">Casa com {new Intl.ListFormat("pt-BR").format(others)}</p> : null}
        </div>
      </div>
      <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,9rem),1fr))] gap-3 desk:hidden">
        {member ? <Way href="/trabalho" icon="work" title="Trabalho" /> : null}
        <Way href="/registros" icon="entries" title="Registros" />
        <Way href="/lembretes" icon="clock" title="Lembretes" meta={error ? "não consegui contar" : count === 0 ? "nenhum em aberto" : `${count} em aberto`} />
      </ul>
      <div className="desk:max-w-2xl">
        <Rows label="Conta">
          {member ? <Row href={CALENDAR} lead={<Icon name="calendar" />} title="Calendário no celular" meta="Datas e lembretes no app Calendário" /> : null}
          {member ? <Row href={EXPORT} lead={<Icon name="copy" />} title="Exportar meus dados" /> : null}
          <Row href="/novidades" lead={<Icon name="star" />} title="Novidades" meta={`Versão ${process.env.APP_VERSION}`} trail={<NewsBadge />} />
        </Rows>
      </div>
      <form action={signOut}>
        <SubmitButton waiting="Saindo…">Sair</SubmitButton>
      </form>
    </Page>
  );
}

const Way = ({ href, icon, title, meta }: { href: string; icon: IconName; title: string; meta?: string }) => (
  <Surface as="li" pressable className="flex min-w-0 flex-col gap-1">
    <Icon name={icon} />
    <Link href={href} className="font-semibold stretch">
      {title}
      <LinkPending />
    </Link>
    {meta ? <p className="text-meta text-muted">{meta}</p> : null}
  </Surface>
);
