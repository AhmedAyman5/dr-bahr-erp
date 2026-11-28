// A saved line's discount in a details table: "10%" / the amount (up to 4 decimals) / "—" (none).
// Usage: { key: "discount", label: "الخصم", render: (line) => <LineDiscountText line={line} /> }
import { formatMoney4, formatNumber } from "../../utils/format";

function LineDiscountText({ line }) {
  if (line.discountPercent !== null && line.discountPercent !== undefined) {
    return <span dir="ltr">{`${formatNumber(line.discountPercent)}%`}</span>;
  }
  if (line.discountValue !== null && line.discountValue !== undefined) {
    return <span dir="ltr">{formatMoney4(line.discountValue)}</span>;
  }
  return "—";
}

export default LineDiscountText;
