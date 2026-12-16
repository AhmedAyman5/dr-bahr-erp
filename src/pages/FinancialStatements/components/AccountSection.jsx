// The pieces of a classic financial statement (قائمة الدخل, الميزانية): ONE table with the columns الكود · الحساب ·
// المبلغ, made of sections (a <tbody> each). Every amount is the server's string (formatMoney, ltr: a minus stays on the
// left, e.g. 4102 "-171.00"); nothing is summed here.
//   StatementTable — the table + its header row; children = AccountSection / ResultRow.
//   AccountSection — a title row, a row per account (the name = a PageLink to its ledger: linkFor(account)), optional
//                    extra rows without a link (حقوق الملكية: the two profit rows), then the total row. No account and
//                    no extra row → "مفيش حركة" + the total (0.00).
//   ResultRow      — one highlighted row (مجمل الربح, صافي الربح, إجمالي الخصوم وحقوق الملكية): tone "green" / "red".
// Usage:
//   <StatementTable label="قائمة الدخل">
//     <AccountSection title="الإيرادات" section={data.revenue} totalLabel="إجمالي الإيرادات" linkFor={(a) => …} />
//     <ResultRow label="مجمل الربح" amount={data.grossIncome} />
//   </StatementTable>
import PageLink from "../../../components/ui/PageLink";
import { formatMoney } from "../../../utils/format";

function Amount({ value }) {
  return (
    <span dir="ltr" className="whitespace-nowrap">
      {formatMoney(value)}
    </span>
  );
}

export function StatementTable({ label, children }) {
  return (
    <div className="overflow-hidden rounded-card border border-surface-border bg-surface shadow-card">
      <table className="w-full text-sm" aria-label={label}>
        <thead className="bg-slate-50 text-slate-600">
          <tr>
            <th className="w-20 px-4 py-2 text-start font-semibold">الكود</th>
            <th className="px-4 py-2 text-start font-semibold">الحساب</th>
            <th className="w-36 px-4 py-2 text-end font-semibold">المبلغ</th>
          </tr>
        </thead>
        {children}
      </table>
    </div>
  );
}

export function AccountSection({ title, section, totalLabel, linkFor, extraRows = [] }) {
  const empty = section.accounts.length === 0 && extraRows.length === 0;
  return (
    <tbody className="border-t border-slate-200">
      <tr>
        <th colSpan={3} scope="colgroup" className="px-4 pt-4 pb-2 text-start text-base font-semibold text-slate-900">
          {title}
        </th>
      </tr>
      {section.accounts.map((account) => (
        <tr key={account.accountId} className="hover:bg-slate-50">
          <td className="px-4 py-2 text-slate-500">
            <span dir="ltr">{account.code}</span>
          </td>
          <td className="px-4 py-2 text-slate-900">
            <PageLink to={linkFor(account)}>{account.name}</PageLink>
          </td>
          <td className="px-4 py-2 text-end text-slate-900">
            <Amount value={account.amount} />
          </td>
        </tr>
      ))}
      {extraRows.map((row) => (
        <tr key={row.label}>
          <td className="px-4 py-2" />
          <td className="px-4 py-2 text-slate-900">{row.label}</td>
          <td className="px-4 py-2 text-end text-slate-900">
            <Amount value={row.amount} />
          </td>
        </tr>
      ))}
      {empty && (
        <tr>
          <td colSpan={3} className="px-4 py-2 text-slate-500">
            مفيش حركة
          </td>
        </tr>
      )}
      <tr className="bg-slate-50 font-bold text-slate-900">
        <td colSpan={2} className="px-4 py-2">
          {totalLabel}
        </td>
        <td className="px-4 py-2 text-end">
          <Amount value={section.total} />
        </td>
      </tr>
    </tbody>
  );
}

const TONES = { green: "text-green-700", red: "text-red-700" };

// big = the statement's last line (صافي الربح / الخسارة): a larger text and a thicker top border.
export function ResultRow({ label, amount, tone, big = false }) {
  const toneClass = TONES[tone] ?? "text-slate-900";
  return (
    <tbody className={big ? "border-t-2 border-slate-300" : "border-t border-slate-200"}>
      <tr className={`bg-slate-50 font-bold ${toneClass} ${big ? "text-lg" : "text-base"}`}>
        <td colSpan={2} className="px-4 py-3">
          {label}
        </td>
        <td className="px-4 py-3 text-end">
          <Amount value={amount} />
        </td>
      </tr>
    </tbody>
  );
}
