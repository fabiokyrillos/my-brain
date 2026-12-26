import { Columns } from "@/components/columns";
import { FiguresShape, LineShape, PanelShape, RowsShape } from "@/components/shapes";
import { MoneyLoading } from "./money-loading";

export default function Loading() {
  return (
    <MoneyLoading page="finanças">
      <LineShape look="month" />
      <Columns
        side
        mixed
        left={
          <>
            <div className="narrow:order-1">
              <PanelShape />
            </div>
            <div className="narrow:order-3">
              <RowsShape rows={3} amount bars control />
            </div>
          </>
        }
        right={
          <>
            <div className="narrow:hidden">
              <RowsShape on="side" rows={3} amount />
            </div>
            <div className="narrow:order-2">
              <FiguresShape figures={2} beside />
            </div>
          </>
        }
      />
    </MoneyLoading>
  );
}
