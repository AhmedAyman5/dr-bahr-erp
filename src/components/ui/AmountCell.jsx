// A money amount in a table cell: the server's string through formatMoney, ltr (a minus stays left), never wrapped.
//   blankZero → 0 shows an EMPTY cell (accounting convention for مدين / دائن columns), except on the total row;
//   total     → the "الإجمالي" row: bold and always shown.
// Usage: <AmountCell value={row.debit} blankZero total={row.rowType === "total"} />
import { formatMoney } from "../../utils/format";

function AmountCell({ value, blankZero = false, total = false }) {
  if (blankZero && !total && Number(value) === 0) return null;
  return (
    <span dir="ltr" className={`whitespace-nowrap ${total ? "font-bold" : ""}`}>
      {formatMoney(value)}
    </span>
  );
}

export default AmountCell;
