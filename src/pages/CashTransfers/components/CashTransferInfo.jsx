// The "بيانات التحويل" card of a cash transfer's details: number, date, branch, من / إلى (each a link to its ledger),
// the amount, the bank fee, what left «من» (amount + fee), the operation number, the journal entry (a link once
// posted; after a cancel it is the original entry, its reversal is linked there), who did what and the notes.
import AuditInfo from "../../../components/documents/AuditInfo";
import { InfoGrid, InfoItem } from "../../../components/documents/InfoGrid";
import SectionCard from "../../../components/documents/SectionCard";
import PageLink from "../../../components/ui/PageLink";
import { formatDay, formatMoney } from "../../../utils/format";

const LINK_CLASSES = "rounded font-medium text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-primary/40";

// "1101 — الخزنة الرئيسية" → its ledger (plain text without reports.accounts).
function AccountName({ account }) {
  if (!account) return "-";
  return (
    <PageLink to={`/accounts/${account.id}/ledger`} title="كشف الحساب" className={LINK_CLASSES}>
      {account.code} — {account.name}
    </PageLink>
  );
}

function EntryLink({ transfer }) {
  if (!transfer.journalEntry) return <span className="text-slate-500">يُنشأ عند الترحيل</span>;
  return (
    <PageLink to={`/journal-entries/${transfer.journalEntry.id}`} dir="ltr" className={LINK_CLASSES}>
      {transfer.journalEntry.code}
    </PageLink>
  );
}

function CashTransferInfo({ transfer }) {
  const fee = Number(transfer.feeAmount);
  return (
    <SectionCard title="بيانات التحويل">
      <InfoGrid>
        <InfoItem label="رقم التحويل">
          <span dir="ltr">{transfer.code}</span>
        </InfoItem>
        <InfoItem label="التاريخ">{formatDay(transfer.transferDate)}</InfoItem>
        <InfoItem label="المبلغ">
          <span dir="ltr" className="text-lg font-bold">
            {formatMoney(transfer.amount)}
          </span>
        </InfoItem>
        <InfoItem label="الفرع">{transfer.branch?.name ?? "-"}</InfoItem>
        <InfoItem label="من">
          <AccountName account={transfer.fromAccount} />
        </InfoItem>
        <InfoItem label="إلى">
          <AccountName account={transfer.toAccount} />
        </InfoItem>
        <InfoItem label="رسوم بنكية">
          {fee > 0 ? <span dir="ltr">{formatMoney(fee)}</span> : <span className="text-slate-500">مفيش</span>}
        </InfoItem>
        {fee > 0 && (
          <InfoItem label="اتخصم من «من»">
            <span dir="ltr">{formatMoney(Number(transfer.amount) + fee)}</span>
          </InfoItem>
        )}
        <InfoItem label="القيد">
          <EntryLink transfer={transfer} />
        </InfoItem>
        <InfoItem label="رقم العملية">{transfer.reference || "-"}</InfoItem>
        <AuditInfo doc={transfer} />
        <InfoItem label="ملاحظات" wide>
          <span className="whitespace-pre-line">{transfer.notes || "-"}</span>
        </InfoItem>
      </InfoGrid>
    </SectionCard>
  );
}

export default CashTransferInfo;
