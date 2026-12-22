import { PageLoading } from "@/components/loading";

export default function Loading() {
  return <PageLoading title="Importar fatura" page="as faturas" blocks={[1, 3]} />;
}
