import { CommitmentsShape, MonthsCardShape, RowsShape } from "@/components/shapes";
import { MoneyLoading } from "../money-loading";

export default function Loading() {
  return (
    <MoneyLoading inner="Compromissos" page="o que já está comprometido">
      <div className="contents tabled:hidden">
        <MonthsCardShape />
        <RowsShape rows={4} amount bars />
      </div>
      <CommitmentsShape />
    </MoneyLoading>
  );
}
