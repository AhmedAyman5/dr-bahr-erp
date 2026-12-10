// The "بيانات السند" card of a voucher's details: number, date, branch, cash box, the party (+ the customer's /
// supplier's CURRENT balance: decision 9, a voucher is not linked to an invoice), the amount, reference, notes and
// the journal entry (a link once posted; after a cancel it is the original entry, its reversal is linked there).
// Then who did what. The party links to its statement (customer / supplier) or ledger (account), the cash box to
// its ledger.
import AuditInfo from "../../../components/documents/AuditInfo";
import { InfoGrid, InfoItem } from "../../../components/documents/InfoGrid";
import SectionCard from "../../../components/documents/SectionCard";
import BalanceCell from "../../../components/ui/BalanceCell";
import PageLink from "../../../components/ui/PageLink";
import { formatDay, formatMoney } from "../../../utils/format";
import { VOUCHER_PARTY_TYPES, getLabel } from "../../../utils/labels";
import { getVoucherParty } from "../voucherTypes";

const BALANCE_LABELS = { CUSTOMER: "رصيد العميل الآن", SUPPLIER: "رصيد المورد الآن" };
const LINK_CLASSES = "rounded font-medium text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-primary/40";

// The statement of the voucher's party: كشف حساب عميل / مورد, or the account's ledger. An employee (Week 7): none
// yet (his statement page comes with the fleet pages) → null = the plain name.
function getPartyStatementPath(voucher) {
  if (voucher.partyType === "CUSTOMER") return `/customers/${voucher.customerId}/statement`;
  if (voucher.partyType === "SUPPLIER") return `/suppliers/${voucher.supplierId}/statement`;
  if (voucher.partyType === "EMPLOYEE") return null;
  return `/accounts/${voucher.accountId}/ledger`;
}

function PartyName({ voucher }) {
  const party = getVoucherParty(voucher);
  if (!party) return "-";
  const path = getPartyStatementPath(voucher);
  if (!path) return party.name;
  return (
    <>
      <PageLink to={path} title="كشف الحساب" className={LINK_CLASSES}>
        {party.name}
      </PageLink>{" "}
      <span dir="ltr" className="text-xs text-slate-500">
        {party.code}
      </span>
    </>
  );
}

function CashAccountName({ voucher }) {
  const cash = voucher.cashAccount;
  if (!cash) return "-";
  return (
    <PageLink to={`/accounts/${voucher.cashAccountId}/ledger`} title="كشف الحساب" className={LINK_CLASSES}>
      {cash.code} — {cash.name}
    </PageLink>
  );
}

function EntryLink({ voucher }) {
  if (!voucher.journalEntry) return <span className="text-slate-500">يُنشأ عند الترحيل</span>;
  return (
    <PageLink
      to={`/journal-entries/${voucher.journalEntry.id}`}
      dir="ltr"
      className={LINK_CLASSES}
    >
      {voucher.journalEntry.code}
    </PageLink>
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
          <CashAccountName voucher={voucher} />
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
