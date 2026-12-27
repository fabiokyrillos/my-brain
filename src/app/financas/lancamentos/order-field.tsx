import { pill } from "@/components/button";
import { LIST_ORDERS, type ListOrder, ORDER_KEYS, isPhoneOrder } from "@/lib/vocab";

/**
 * "Ordenar": the order of the list, the first group of the filters on a phone. A computer has it in the heads of its table,
 * and there this only keeps, in the same form, what was chosen. The one that a list starts on is not named in an address; one that only a head gives is here while it is in use.
 */
export const OrderField = ({ order }: { order: ListOrder }) => (
  <fieldset className="desk:hidden">
    <legend className="mb-2 text-label">Ordenar</legend>
    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,8.5rem),1fr))] gap-2">
      {[...ORDER_KEYS, ...(isPhoneOrder(order) ? [] : [order])].map((o) => (
        <label key={o} className={`${pill(false)} justify-center has-checked:border-night has-checked:bg-night has-checked:text-on-night`}>
          <input type="radio" name="ordem" value={o === "newest" ? "" : o} defaultChecked={o === order} className="sr-only" />
          {LIST_ORDERS[o]}
        </label>
      ))}
    </div>
  </fieldset>
);
