// A count line's difference in pieces: < 0 "عجز 2" (red) · > 0 "زيادة 1" (green) · 0 "مطابق" (gray) · null "—".
// Used by the DRAFT sheet (الفرق المبدئي, a preview) and the POSTED result (الفرق, from the server).
import { formatQuantity } from "../../../utils/format";

function DifferenceText({ value }) {
  if (value === null || value === undefined) return <span className="text-slate-400">—</span>;
  const number = Number(value);
  if (number === 0) return <span className="text-slate-500">مطابق</span>;
  const amount = <span dir="ltr">{formatQuantity(Math.abs(number))}</span>;
  return number < 0 ? (
    <span className="whitespace-nowrap font-semibold text-red-600">عجز {amount}</span>
  ) : (
    <span className="whitespace-nowrap font-semibold text-green-700">زيادة {amount}</span>
  );
}

export default DifferenceText;
