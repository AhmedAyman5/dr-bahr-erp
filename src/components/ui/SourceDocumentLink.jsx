// The document number of a stock movement or a journal entry (رقم المستند), e.g. in كارت الصنف, حركات المخزون and
// القيود اليومية (an entry has the same sourceType / sourceId / sourceCode; RV / PV become links with the vouchers).
//   sourceType "PI" (purchase invoice) → a link to /purchase-invoices/:sourceId
//   sourceType "PR" (purchase return)  → a link to /purchase-returns/:sourceId
//   sourceType "SI" (sales invoice)    → a link to /sales-invoices/:sourceId
//   sourceType "SR" (sales return)     → a link to /sales-returns/:sourceId
//   sourceType "ST" (stock transfer)   → a link to /stock-transfers/:sourceId
//   sourceType "SC" (stock count)      → a link to /stock-counts/:sourceId (an ADJUSTMENT «تسوية جرد»)
//   sourceType "RV" (receipt voucher)  → a link to /receipt-vouchers/:sourceId (journal entries only)
//   sourceType "PV" (payment voucher)  → a link to /payment-vouchers/:sourceId (journal entries only)
//   another document type (no page yet) → the number as plain text
//   no document (OPENING / ADJUSTMENT) → "-"
// Usage: <SourceDocumentLink movement={row} />   (row: sourceType, sourceId, sourceCode)
import { Link } from "react-router-dom";
import { formatSourceCode } from "../../utils/format";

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
};

function SourceDocumentLink({ movement }) {
  const text = formatSourceCode(movement);
  if (text === "-") return text;
  const basePath = DOCUMENT_PAGES[movement.sourceType];
  if (!basePath || !movement.sourceId) return <span dir="ltr">{text}</span>;
  return (
    <Link
      to={`${basePath}/${movement.sourceId}`}
      dir="ltr"
      className="rounded font-medium text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-primary/40"
    >
      {text}
    </Link>
  );
}

export default SourceDocumentLink;
