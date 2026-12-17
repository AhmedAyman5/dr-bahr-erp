// The "بيانات السلفة" card of an advance's details: number, date, the employee (→ his statement), the branch, the
// amount, the installment + the first month + the plan, the cash box (→ its ledger), what the payrolls took back
// and what is left (POSTED only), the journal entry, who did what and the notes.
import AuditInfo from "../../../components/documents/AuditInfo";
import { InfoGrid, InfoItem } from "../../../components/documents/InfoGrid";
import SectionCard from "../../../components/documents/SectionCard";
import PageLink from "../../../components/ui/PageLink";
import { formatDay, formatMoney, formatMonth } from "../../../utils/format";
import { planText } from "../advanceHelpers";

const LINK_CLASSES = "rounded font-medium text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-primary/40";

function AdvanceInfo({ advance }) {
  const { employee, cashAccount, journalEntry } = advance;
  return (
    <SectionCard title="بيانات السلفة">
      <InfoGrid>
        <InfoItem label="رقم السلفة">
          <span dir="ltr">{advance.code}</span>
        </InfoItem>
        <InfoItem label="التاريخ">{formatDay(advance.advanceDate)}</InfoItem>
        <InfoItem label="المبلغ">
          <span dir="ltr" className="text-lg font-bold">
            {formatMoney(advance.amount)}
          </span>
        </InfoItem>
        <InfoItem label="الموظف">
          {employee ? (
            <PageLink to={`/employees/${employee.id}/statement`} title="كشف الحساب" className={LINK_CLASSES}>
              {employee.fullName}
            </PageLink>
          ) : (
            "-"
          )}
        </InfoItem>
        <InfoItem label="الفرع">{advance.branch?.name ?? "-"}</InfoItem>
        <InfoItem label="القسط الشهري">
          <span dir="ltr">{formatMoney(advance.installmentAmount)}</span>
        </InfoItem>
        <InfoItem label="أول شهر خصم">{formatMonth(advance.startMonth)}</InfoItem>
        <InfoItem label="الخطة">{planText(advance.amount, advance.installmentAmount, advance.startMonth) || "-"}</InfoItem>
        <InfoItem label="اتصرفت من">
          {cashAccount ? (
            <PageLink to={`/accounts/${cashAccount.id}/ledger`} title="كشف الحساب" className={LINK_CLASSES}>
              {cashAccount.code} — {cashAccount.name}
            </PageLink>
          ) : (
            "-"
          )}
        </InfoItem>
        {advance.status === "POSTED" && (
          <>
            <InfoItem label="اتخصم من المرتب">
              <span dir="ltr">{formatMoney(advance.deducted)}</span>
            </InfoItem>
            <InfoItem label="الباقي على الموظف">
              <span dir="ltr" className="font-semibold">
                {formatMoney(advance.remaining)}
              </span>
            </InfoItem>
          </>
        )}
        <InfoItem label="القيد">
          {journalEntry ? (
            <PageLink to={`/journal-entries/${journalEntry.id}`} dir="ltr" className={LINK_CLASSES}>
              {journalEntry.code}
            </PageLink>
          ) : (
            <span className="text-slate-500">بيتعمل لما السلفة تتصرف</span>
          )}
        </InfoItem>
        <AuditInfo doc={advance} feminine />
        <InfoItem label="ملاحظات" wide>
          <span className="whitespace-pre-line">{advance.notes || "-"}</span>
        </InfoItem>
      </InfoGrid>
    </SectionCard>
  );
}

export default AdvanceInfo;
