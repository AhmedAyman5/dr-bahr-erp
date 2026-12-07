// The "بيانات العرض" card of a quotation's details: supplier, branch, warehouse, dates, the invoice it became
// (CONVERTED only), who created / changed it, notes.
// invoice = { code, status } of that invoice, { deleted: true } when it was deleted later, or null.
// "الفاتورة محذوفة" is only for old data from before backend fix 402c4b2: deleting a converted DRAFT now puts
// the quotation back to ACCEPTED (no invoice link left).
import AuditInfo from "../../../components/documents/AuditInfo";
import { InfoGrid, InfoItem } from "../../../components/documents/InfoGrid";
import SectionCard from "../../../components/documents/SectionCard";
import PageLink from "../../../components/ui/PageLink";
import StackedCell from "../../../components/ui/StackedCell";
import StatusBadge from "../../../components/ui/StatusBadge";
import { formatDay } from "../../../utils/format";

function QuotationInfo({ quotation, invoice }) {
  function renderInvoice() {
    if (!invoice) return "—";
    if (invoice.deleted) return <span className="text-slate-400">الفاتورة محذوفة</span>;
    return (
      <span className="inline-flex items-center gap-2">
        <PageLink
          to={`/purchase-invoices/${quotation.convertedToInvoiceId}`}
          dir="ltr"
          className="font-medium text-primary hover:underline"
        >
          {invoice.code}
        </PageLink>
        <StatusBadge status={invoice.status} />
      </span>
    );
  }

  return (
    <SectionCard title="بيانات العرض">
      <InfoGrid>
        <InfoItem label="المورد">
          <StackedCell main={quotation.supplier?.name ?? "-"} sub={quotation.supplier?.code} />
        </InfoItem>
        <InfoItem label="الفرع">{quotation.branch?.name ?? "-"}</InfoItem>
        <InfoItem label="المخزن">{quotation.warehouse?.name ?? "بدون مخزن"}</InfoItem>
        <InfoItem label="تاريخ العرض">{formatDay(quotation.quotationDate)}</InfoItem>
        <InfoItem label="صالح حتى">{quotation.validUntil ? formatDay(quotation.validUntil) : "—"}</InfoItem>
        {quotation.status === "CONVERTED" && <InfoItem label="الفاتورة الناتجة">{renderInvoice()}</InfoItem>}
        <AuditInfo doc={quotation} />
        <InfoItem label="ملاحظات" wide>
          <span className="whitespace-pre-line">{quotation.notes || "—"}</span>
        </InfoItem>
      </InfoGrid>
    </SectionCard>
  );
}

export default QuotationInfo;
