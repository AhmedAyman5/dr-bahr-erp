// The "بيانات المسير" card of a payroll's details: number, الفرع, الشهر, تاريخ الصرف, الصرف من (→ its ledger), عدد
// الموظفين, the 4 totals of the header (المستحق / التأمينات / السلف / الصافي: the server's, = the sums of the lines),
// the journal entry (→ the entry), who did what (posted by / on, cancelled by / on) and the notes.
import AuditInfo from "../../../components/documents/AuditInfo";
import { InfoGrid, InfoItem } from "../../../components/documents/InfoGrid";
import SectionCard from "../../../components/documents/SectionCard";
import PageLink from "../../../components/ui/PageLink";
import { formatCount, formatDay, formatMoney, formatMonth } from "../../../utils/format";

const LINK_CLASSES = "rounded font-medium text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-primary/40";

function Money({ value, strong = false }) {
  const negative = Number(value) < 0;
  return (
    <span dir="ltr" className={`${strong ? "text-lg font-bold" : "font-semibold"} ${negative ? "text-red-700" : ""}`}>
      {formatMoney(value)}
    </span>
  );
}

function PayrollInfo({ payroll }) {
  const { cashAccount, journalEntry } = payroll;
  return (
    <SectionCard title="بيانات المسير">
      <InfoGrid>
        <InfoItem label="رقم المسير">
          <span dir="ltr">{payroll.code}</span>
        </InfoItem>
        <InfoItem label="الفرع">{payroll.branch?.name ?? "-"}</InfoItem>
        <InfoItem label="الشهر">{formatMonth(payroll.month)}</InfoItem>
        <InfoItem label="عدد الموظفين">{formatCount(payroll.employeesCount, "موظف", "موظفين")}</InfoItem>
        <InfoItem label="تاريخ الصرف">
          {payroll.payDate ? formatDay(payroll.payDate) : <span className="text-amber-700">لسه ماتحددش</span>}
        </InfoItem>
        <InfoItem label="الصرف من">
          {cashAccount ? (
            <PageLink to={`/accounts/${cashAccount.id}/ledger`} title="كشف الحساب" className={LINK_CLASSES}>
              {cashAccount.code} — {cashAccount.name}
            </PageLink>
          ) : (
            <span className="text-amber-700">لسه ماتحددش</span>
          )}
        </InfoItem>
        <InfoItem label="القيد">
          {journalEntry ? (
            <PageLink to={`/journal-entries/${journalEntry.id}`} dir="ltr" className={LINK_CLASSES}>
              {journalEntry.code}
            </PageLink>
          ) : (
            <span className="text-slate-500">بيتعمل لما الرواتب تتصرف</span>
          )}
        </InfoItem>
        <InfoItem label="المستحق">
          <Money value={payroll.earnedTotal} />
        </InfoItem>
        <InfoItem label="التأمينات">
          <Money value={payroll.insuranceTotal} />
        </InfoItem>
        <InfoItem label="السلف">
          <Money value={payroll.advanceTotal} />
        </InfoItem>
        <InfoItem label="الصافي">
          <Money value={payroll.netTotal} strong />
        </InfoItem>
        <AuditInfo doc={payroll} />
        <InfoItem label="ملاحظات" wide>
          <span className="whitespace-pre-line">{payroll.notes || "-"}</span>
        </InfoItem>
      </InfoGrid>
    </SectionCard>
  );
}

export default PayrollInfo;
