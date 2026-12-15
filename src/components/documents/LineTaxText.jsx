// A saved line's tax rate in a details table (Week 9: every line has its own rate): "14" / «معفي» (0) / "—".
// Usage: { key: "taxPercent", label: "الضريبة %", render: (line) => <LineTaxText rate={line.taxPercent} /> }
// (the sales / purchase returns forms pass the invoice line's rate: read only).
import { lineRateText } from "../../utils/taxRates";

function LineTaxText({ rate }) {
  const text = lineRateText(rate);
  // A number reads left to right; «معفي» / "—" as they are.
  return Number(rate) > 0 ? <span dir="ltr">{text}</span> : <span className="text-slate-500">{text}</span>;
}

export default LineTaxText;
