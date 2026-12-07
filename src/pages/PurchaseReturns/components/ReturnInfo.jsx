// The "بيانات المرتجع" card of a return's details: supplier, the original invoice (or "بدون فاتورة"), date,
// branch / warehouse, currency, reason, who did what, notes.
// currency = the invoice's currency (linked) or the default currency (not linked), or null.
import AuditInfo from "../../../components/documents/AuditInfo";
import { InfoGrid, InfoItem } from "../../../components/documents/InfoGrid";
import SectionCard from "../../../components/documents/SectionCard";
import PageLink from "../../../components/ui/PageLink";
import StackedCell from "../../../components/ui/StackedCell";
import { formatDay } from "../../../utils/format";

function ReturnInfo({ ret, currency }) {
  const invoice = ret.purchaseInvoice;
  return (
    <SectionCard title="بيانات المرتجع">
      <InfoGrid>
        <InfoItem label="المورد">
          <StackedCell main={ret.supplier?.name ?? "-"} sub={ret.supplier?.code} />
        </InfoItem>
        <InfoItem label="الفاتورة الأصلية">
          {invoice ? (
            <StackedCell
              main={
                <PageLink to={`/purchase-invoices/${invoice.id}`} dir="ltr" className="font-medium text-primary hover:underline">
                  {invoice.code}
                </PageLink>
              }
              sub={
                <>
                  {formatDay(invoice.invoiceDate)}
                  {invoice.supplierInvoiceNumber && (
                    <>
                      {" "}
                      · فاتورة المورد <bdi>{invoice.supplierInvoiceNumber}</bdi>
                    </>
                  )}
                </>
              }
            />
          ) : (
            "بدون فاتورة"
          )}
        </InfoItem>
        <InfoItem label="تاريخ المرتجع">{formatDay(ret.returnDate)}</InfoItem>
        <InfoItem label="الفرع">{ret.branch?.name ?? "-"}</InfoItem>
        <InfoItem label="المخزن">{ret.warehouse?.name ?? "-"}</InfoItem>
        <InfoItem label="العملة">{currency ? `${currency.name} (${currency.code})` : "-"}</InfoItem>
        <InfoItem label="سبب الإرجاع">{ret.reason || "—"}</InfoItem>
        <AuditInfo doc={ret} />
        <InfoItem label="ملاحظات" wide>
          <span className="whitespace-pre-line">{ret.notes || "—"}</span>
        </InfoItem>
      </InfoGrid>
    </SectionCard>
  );
}

export default ReturnInfo;
