import { ChartShape, RowsShape } from "@/components/shapes";
import { MoneyLoading } from "../money-loading";

export default function Loading() {
  return (
    <MoneyLoading inner="Compromissos" page="o que já está comprometido">
      <ChartShape />
      <RowsShape rows={4} amount bars />
    </MoneyLoading>
  );
}
