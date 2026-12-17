// The document number of a stock movement or a journal entry (رقم المستند), e.g. in كارت الصنف, حركات المخزون and
// القيود اليومية, كشوف الحساب and فحص السلامة (an entry has the same sourceType / sourceId / sourceCode).
//   sourceType "PI" (purchase invoice) → a link to /purchase-invoices/:sourceId
//   sourceType "PR" (purchase return)  → a link to /purchase-returns/:sourceId
//   sourceType "SI" (sales invoice)    → a link to /sales-invoices/:sourceId
//   sourceType "SR" (sales return)     → a link to /sales-returns/:sourceId
//   sourceType "ST" (stock transfer)   → a link to /stock-transfers/:sourceId
//   sourceType "SC" (stock count)      → a link to /stock-counts/:sourceId (an ADJUSTMENT «تسوية جرد»)
//   sourceType "RV" (receipt voucher)  → a link to /receipt-vouchers/:sourceId (journal entries only)
//   sourceType "PV" (payment voucher)  → a link to /payment-vouchers/:sourceId (journal entries only)
//   sourceType "VX" (vehicle expense)  → a link to /vehicle-expenses/:sourceId (Week 7, journal entries only)
//   sourceType "VD" (vehicle day)      → a link to /vehicle-days/:sourceId (Week 7, journal entries only)
//   sourceType "CT" (cash transfer)    → a link to /cash-transfers/:sourceId (Week 8, journal entries only)
//   sourceType "SW" (scrap note)       → a link to /scrap-notes/:sourceId (Week 8: entries + SCRAP movements)
//   sourceType "MO" (maintenance order) → a link to /maintenance-orders/:sourceId (Week 8: entries + MAINTENANCE movements)
//   sourceType "LC" (purchase cost)    → a link to /purchase-costs/:sourceId (Week 10: entries + LANDED_COST movements)
//   sourceType "EA" (employee advance) → a link to /employee-advances/:sourceId (Week 11: entries, an employee's
//                                        statement)
//   sourceType "PY" (payroll)          → a link to /payrolls/:sourceId (Week 11: entries, statements)
//   another document type (no details page) → the number as plain text
//   no document (OPENING / ADJUSTMENT) → "-"
// A page the session user may not open → the number as plain text (PageLink).
// Usage: <SourceDocumentLink movement={row} />   (row: sourceType, sourceId, sourceCode)
import { formatSourceCode } from "../../utils/format";
import PageLink from "./PageLink";

// The document types that have a details page.
const DOCUMENT_PAGES = {
  PI: "/purchase-invoices",
  PR: "/purchase-returns",
  SI: "/sales-invoices",
  SR: "/sales-returns",
  ST: "/stock-transfers",
  SC: "/stock-counts",
  RV: "/receipt-vouchers",
  PV: "/payment-vouchers",
  VX: "/vehicle-expenses",
  VD: "/vehicle-days",
  CT: "/cash-transfers",
  SW: "/scrap-notes",
  MO: "/maintenance-orders",
  LC: "/purchase-costs",
  EA: "/employee-advances",
  PY: "/payrolls",
};

function SourceDocumentLink({ movement }) {
  const text = formatSourceCode(movement);
  if (text === "-") return text;
  const basePath = DOCUMENT_PAGES[movement.sourceType];
  if (!basePath || !movement.sourceId) return <span dir="ltr">{text}</span>;
  return (
    <PageLink to={`${basePath}/${movement.sourceId}`} dir="ltr">
      {text}
    </PageLink>
  );
}

export default SourceDocumentLink;
