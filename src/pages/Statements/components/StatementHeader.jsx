// The top card of a statement: the customer / supplier / account (name + code), the customer's credit limit, the
// account's type (+ a note for a group account) and the balance — the SERVER's closingBalance (big).
// With a date range the balance is the one at the END of the period ("الرصيد في نهاية الفترة"), else today's;
// with a من تاريخ also "رصيد أول المدة" (openingBalance: the balance before that day).
// Usage: <StatementHeader config={config} statement={statement} openingDate={dateFrom} hasDates={…} />
import SectionCard from "../../../components/documents/SectionCard";
import { InfoGrid, InfoItem } from "../../../components/documents/InfoGrid";
import BalanceCell from "../../../components/ui/BalanceCell";
import { formatDay, formatMoney } from "../../../utils/format";
import { ACCOUNT_TYPES, getLabel } from "../../../utils/labels";
import { getBalanceProps } from "../statementKinds";

// A credit limit of 0 means "no limit" (statements.txt "The credit limit").
function formatCreditLimit(value) {
  return Number(value) > 0 ? formatMoney(value) : "بدون حد";
}

function StatementHeader({ config, statement, openingDate, hasDates }) {
  const record = statement[config.recordKey];
  const balanceProps = getBalanceProps(config, record);

  return (
    <SectionCard title={`بيانات ${config.recordLabel}`}>
      <InfoGrid>
        <InfoItem label={config.recordLabel}>
          <span className="font-semibold">{record[config.nameKey]}</span>{" "}
          <span dir="ltr" className="text-slate-500">
            {record.code}
          </span>
        </InfoItem>
        {config.kind === "customer" && (
          <InfoItem label="الحد الائتماني">
            <span dir="ltr">{formatCreditLimit(record.creditLimit)}</span>
          </InfoItem>
        )}
        {config.kind === "account" && (
          <InfoItem label="نوع الحساب">
            {getLabel(ACCOUNT_TYPES, record.type)}
            {record.isGroup && (
              <span className="mt-0.5 block text-xs text-slate-500">حساب رئيسي — يجمع حركات الحسابات تحته</span>
            )}
          </InfoItem>
        )}
      </InfoGrid>
      {/* The balances on their own row: (رصيد أول المدة) + the balance, side by side. */}
      <dl className="mt-4 flex flex-wrap items-start gap-x-12 gap-y-4 border-t border-slate-100 pt-4">
        {openingDate && (
          <InfoItem label={`رصيد أول المدة (قبل ${formatDay(openingDate)})`}>
            <BalanceCell value={statement.openingBalance} large {...balanceProps} />
          </InfoItem>
        )}
        <InfoItem label={hasDates ? "الرصيد في نهاية الفترة" : "الرصيد الحالي"}>
          <BalanceCell value={statement.closingBalance} large {...balanceProps} />
        </InfoItem>
      </dl>
    </SectionCard>
  );
}

export default StatementHeader;
