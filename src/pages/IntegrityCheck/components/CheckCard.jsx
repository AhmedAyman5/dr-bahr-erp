// One check of فحص السلامة: the Arabic title + a badge "سليم" (green) / "به مشكلة" (red), the one-line explanation
// and the check's details in Arabic. An unknown check name (new on the server) → its name (ltr) + the badge only.
// Usage: <CheckCard check={{ name, ok, details }} />
import SectionCard from "../../../components/documents/SectionCard";
import { getCheckTexts } from "../integrityChecks";
import DocumentsDetails from "./DocumentsDetails";
import EntriesBalancedDetails from "./EntriesBalancedDetails";
import InventoryValueDetails from "./InventoryValueDetails";
import { LedgerDetails, PartyLinesDetails } from "./DetailRows";

const DETAILS = {
  ENTRIES_BALANCED: EntriesBalancedDetails,
  LEDGER_BALANCED: LedgerDetails,
  DOCUMENTS_HAVE_ENTRIES: DocumentsDetails,
  PARTY_LINES: PartyLinesDetails,
  INVENTORY_VALUE: InventoryValueDetails,
};

function CheckBadge({ ok }) {
  const classes = ok ? "border-green-200 bg-green-50 text-green-700" : "border-red-200 bg-red-50 text-red-700";
  return (
    <span className={`inline-flex shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-medium ${classes}`}>
      {ok ? "سليم" : "به مشكلة"}
    </span>
  );
}

function CheckCard({ check }) {
  const texts = getCheckTexts(check.name);
  const Details = DETAILS[check.name];
  const title = (
    <span className="flex flex-wrap items-center justify-between gap-2">
      {texts ? <span>{texts.title}</span> : <span dir="ltr">{check.name}</span>}
      <CheckBadge ok={check.ok} />
    </span>
  );

  return (
    <SectionCard title={title}>
      {texts && <p className="mb-3 text-sm text-slate-500">{texts.explanation}</p>}
      {texts && Details && check.details && <Details details={check.details} />}
    </SectionCard>
  );
}

export default CheckCard;
