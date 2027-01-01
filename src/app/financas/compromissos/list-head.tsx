/** The head of a list of a phone: what it adds up to, with what one line says of it, and at most one small control. */
export const ListHead = ({ amount, words, control }: { amount: string | null; words: string; control?: React.ReactNode }) => (
  <div className="flex min-h-control flex-wrap items-center justify-between gap-x-3 gap-y-2 pt-1">
    <div className="min-w-0 flex-1 basis-40">
      {amount ? <h2 className="fit-title-2/6 whitespace-nowrap">{amount}</h2> : null}
      <p className="text-label font-normal text-muted">{words}</p>
    </div>
    {control}
  </div>
);
