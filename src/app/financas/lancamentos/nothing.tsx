import { Empty } from "@/components/block";
import { FirstLaunch } from "../nothing";

/** What a view says when the filters let nothing through. "Limpar filtros" is right above it, beside the filters in use. */
export const NoneOfThese = () => <Empty title="Nada com estes filtros.">Mude a busca, os filtros ou o período.</Empty>;

/** The same of a period that has nothing, with no filter. */
export const NoneYet = ({ title = "Nenhum lançamento neste período." }: { title?: string }) => (
  <Empty title={title} action={<FirstLaunch />}>
    O que você lança ou importa de uma fatura aparece aqui.
  </Empty>
);
