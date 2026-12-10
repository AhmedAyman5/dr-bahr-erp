// Label → value rows of a check's details, and the two checks that are only that:
//   LEDGER_BALANCED (إجمالي المدين · إجمالي الدائن · الفرق) and PARTY_LINES (its counters, PARTY_LINE_COUNTS).
// Usage: <DetailRows rows={[{ label, value }]} /> · <LedgerDetails details={check.details} /> · <PartyLinesDetails ... />
import { formatMoney, formatNumber } from "../../../utils/format";
import { PARTY_LINE_COUNTS } from "../integrityChecks";

export function DetailRows({ rows }) {
  return (
    <dl className="flex flex-wrap gap-x-8 gap-y-2 text-sm">
      {rows.map((row) => (
        <div key={row.label} className="flex items-center gap-2">
          <dt className="text-slate-500">{row.label}:</dt>
          <dd className="font-semibold text-slate-900">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Money({ value }) {
  return <span dir="ltr">{formatMoney(value)}</span>;
}

export function LedgerDetails({ details }) {
  return (
    <DetailRows
      rows={[
        { label: "إجمالي المدين", value: <Money value={details.totalDebit} /> },
        { label: "إجمالي الدائن", value: <Money value={details.totalCredit} /> },
        { label: "الفرق", value: <Money value={details.difference} /> },
      ]}
    />
  );
}

export function PartyLinesDetails({ details }) {
  return (
    <DetailRows
      rows={PARTY_LINE_COUNTS.filter((count) => count.key in details).map((count) => ({
        label: count.label,
        value: formatNumber(details[count.key]),
      }))}
    />
  );
}
