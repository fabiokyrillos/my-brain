import { BarsPanelShape, CommitmentsShape, LineShape, RowsShape } from "@/components/shapes";
import { MoneyLoading } from "../money-loading";

export default function Loading() {
  return (
    <MoneyLoading inner="Compromissos" page="o que já está comprometido">
      <div className="contents tabled:hidden">
        <BarsPanelShape />
        <div className="flex min-w-0 flex-col gap-3">
          <LineShape look="segments" />
          <RowsShape rows={6} lead="ring" amount control />
        </div>
      </div>
      <CommitmentsShape />
    </MoneyLoading>
  );
}
