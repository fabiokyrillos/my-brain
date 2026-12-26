import { Columns } from "@/components/columns";
import { FiguresShape, LineShape, MonthsCardShape, PanelShape, RowsShape } from "@/components/shapes";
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
            <div className="@container/pair narrow:order-3">
              <div className="grid gap-x-6 gap-y-section desk:@min-[48rem]/pair:grid-cols-2">
                <MonthsCardShape />
                <RowsShape rows={3} amount bars control />
              </div>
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
