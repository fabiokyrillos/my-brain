/**
 * How Hoje is laid out, by the room that the page has: one column in the order of a phone; two; or, on a computer with
 * 60rem of page, the head, the money and the trip side by side, and three columns under them, each as high as what it
 * holds. A heading has room of its own over it, so that on a phone the parts stand close. The parts are written in the order of a phone; in columns they are read by rows, as they are seen.
 */
export const TodayGrid = ({ children }: { children: React.ReactNode }) => (
  <div className="flex flex-col gap-3 desk:gap-section wide:grid wide:grid-cols-2 wide:[grid-auto-flow:row_dense] wide:items-start wide:gap-x-6 wide:[reading-flow:grid-rows] trio:grid-cols-3 trio:grid-rows-[auto_auto_1fr]">{children}</div>
);

/** Where each part stands. Without a trip the money has the third column, and without either the head has the row. */
export const place = {
  head: (money: boolean, trip: boolean) =>
    `wide:col-start-1 wide:row-start-1 ${money ? "" : "wide:col-span-2"} ${money && trip ? "trio:col-span-1" : money || trip ? "trio:col-span-2" : "trio:col-span-3"}`,
  money: (trip: boolean) => `wide:col-start-2 wide:row-start-1 ${trip ? "" : "trio:col-start-3"}`,
  trip: "wide:col-span-2 wide:row-start-2 trio:col-span-1 trio:col-start-3 trio:row-start-1",
  own: "wide:col-start-1 trio:row-span-2",
  board: "wide:col-start-2 trio:col-start-3",
  next: "wide:col-start-1 trio:col-start-2 trio:row-span-2",
  last: "wide:col-start-2 trio:col-start-3",
};
const column = "flex min-w-0 flex-col gap-3 desk:gap-section";
/** One place of the grid, with what it holds one under the other. Nothing when it holds nothing. */
export const Place = ({ at, children }: { at: string; children: React.ReactNode }) => <div className={`${column} empty:hidden ${at}`}>{children}</div>;
