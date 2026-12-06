// The "بيانات السند" card of a voucher's details: number, date, branch, cash box, the party (+ the customer's /
// supplier's CURRENT balance: decision 9, a voucher is not linked to an invoice), the amount, reference, notes and
// the journal entry (a link once posted; after a cancel it is the original entry, its reversal is linked there).
// Then who did what.
import { Link } from "react-router-dom";
import AuditInfo from "../../../components/documents/AuditInfo";
import { InfoGrid, InfoItem } from "../../../components/documents/InfoGrid";
import SectionCard from "../../../components/documents/SectionCard";
import BalanceCell from "../../../components/ui/BalanceCell";
import { formatDay, formatMoney } from "../../../utils/format";
import { VOUCHER_PARTY_TYPES, getLabel } from "../../../utils/labels";
import { getVoucherParty } from "../voucherTypes";

const BALANCE_LABELS = { CUSTOMER: "رصيد العميل الآن", SUPPLIER: "رصيد المورد الآن" };

function PartyName({ voucher }) {
  const party = getVoucherParty(voucher);
  if (!party) return "-";
  return (
    <>
      {party.name}{" "}
      <span dir="ltr" className="text-xs text-slate-500">
        {party.code}
      </span>
    </>
  );
}

function EntryLink({ voucher }) {
  if (!voucher.journalEntry) return <span className="text-slate-500">يُنشأ عند الترحيل</span>;
  return (
    <Link
      to={`/journal-entries/${voucher.journalEntry.id}`}
      dir="ltr"
      className="rounded font-medium text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-primary/40"
    >
      {voucher.journalEntry.code}
    </Link>
  );
}

// party = GET /customer/:id or /supplier/:id (with "balance"), null for an ACCOUNT party or a deleted one.
function VoucherInfo({ voucher, party }) {
  const balanceLabel = BALANCE_LABELS[voucher.partyType];
  return (
    <SectionCard title="بيانات السند">
      <InfoGrid>
        <InfoItem label="رقم السند">
          <span dir="ltr">{voucher.code}</span>
        </InfoItem>
        <InfoItem label="تاريخ السند">{formatDay(voucher.voucherDate)}</InfoItem>
        <InfoItem label="المبلغ">
          <span dir="ltr" className="text-lg font-bold">
            {formatMoney(voucher.amount)}
          </span>
        </InfoItem>
        <InfoItem label="الفرع">{voucher.branch?.name ?? "-"}</InfoItem>
        <InfoItem label="الخزنة / البنك">
          {voucher.cashAccount ? `${voucher.cashAccount.code} — ${voucher.cashAccount.name}` : "-"}
        </InfoItem>
        <InfoItem label="نوع الطرف">{getLabel(VOUCHER_PARTY_TYPES, voucher.partyType)}</InfoItem>
        <InfoItem label="الطرف">
          <PartyName voucher={voucher} />
        </InfoItem>
        {balanceLabel && (
          <InfoItem label={balanceLabel}>
            {party ? <BalanceCell value={party.balance} party={voucher.partyType === "CUSTOMER" ? "customer" : "supplier"} /> : "-"}
          </InfoItem>
        )}
        <InfoItem label="القيد">
          <EntryLink voucher={voucher} />
        </InfoItem>
        <InfoItem label="رقم الإيصال / التحويل">{voucher.reference || "-"}</InfoItem>
        <AuditInfo doc={voucher} />
        <InfoItem label="البيان" wide>
          <span className="whitespace-pre-line">{voucher.notes || "-"}</span>
        </InfoItem>
      </InfoGrid>
    </SectionCard>
  );
}

export default VoucherInfo;
