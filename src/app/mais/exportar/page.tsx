import type { Metadata } from "next";
import { BackLink } from "@/components/back-link";
import { Block, Row, Rows } from "@/components/block";
import { Columns } from "@/components/columns";
import { Icon } from "@/components/icons";
import { Page, PageHead } from "@/components/page";
import { requireMember } from "@/lib/session";
import { Download } from "./download";
import { hasExportReminder } from "./read";
import { Remind } from "./remind";

export const metadata: Metadata = { title: "Exportar meus dados · My Brain" };

const GOES = ["Lançamentos, parcelas e custos de todo mês", "Registros, lembretes e datas", "Tarefas e compras da casa", "Viagens, cidades, dicas e lugares", "Suas conversas com o assistente"];
const STAYS = ["Anexos e fotos: vai só a lista deles", "O que é só da outra pessoa"];

/** Where a member takes a copy of what they have here. `falhou`: they come from a file that could not be made. */
export default async function ExportPage({ searchParams }: { searchParams: Promise<{ falhou?: string }> }) {
  const { supabase: db, userId } = await requireMember();
  const [{ falhou }, has] = await Promise.all([searchParams, hasExportReminder(db, userId)]);
  return (
    <Page>
      <PageHead title="Exportar meus dados" back={<BackLink href="/mais">Conta e mais</BackLink>} />
      <p>Baixe uma cópia do que você tem aqui, para guardar fora do My Brain.</p>
      <Columns
        left={
          <>
            <List title="O que vai no arquivo" items={GOES} mark={<Icon name="check" size={20} stroke={2.6} />} />
            <List title="O que não vai" items={STAYS} mark={<Icon name="close" size={20} stroke={2.6} className="text-muted" />} />
          </>
        }
        right={
          <>
            <p className="text-muted">Uma planilha por assunto, que abre no Excel, e uma cópia exata de tudo. O arquivo tem dados pessoais e valores: guarde em lugar seguro.</p>
            <Download failed={falhou !== undefined} />
            <Remind has={has === true} />
          </>
        }
      />
    </Page>
  );
}

const List = ({ title, items, mark }: { title: string; items: string[]; mark: React.ReactNode }) => (
  <Block title={title}>
    <Rows label={title}>
      {items.map((item) => (
        <Row key={item} lead={mark} title={item} />
      ))}
    </Rows>
  </Block>
);
