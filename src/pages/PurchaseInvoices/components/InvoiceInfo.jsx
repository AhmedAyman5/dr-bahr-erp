// The "بيانات الفاتورة" card of an invoice's details: supplier + bill number, dates, branch / warehouse, payment,
// currency (+ the exchange rate of another currency), the quotation it came from, who did what, notes.
// defaultCurrency = the company's default currency (its symbol after the exchange rate).
// supplier = GET /supplier/:id (Week 4: "رصيد المورد الآن"; null = deleted → "-").
import AuditInfo from "../../../components/documents/AuditInfo";
import { InfoGrid, InfoItem } from "../../../components/documents/InfoGrid";
import SectionCard from "../../../components/documents/SectionCard";
import BalanceCell from "../../../components/ui/BalanceCell";
import PageLink from "../../../components/ui/PageLink";
import StackedCell from "../../../components/ui/StackedCell";
import { formatDay, formatMoney4 } from "../../../utils/format";
import { PAYMENT_TYPES, getLabel } from "../../../utils/labels";

function InvoiceInfo({ invoice, supplier, isDefaultCurrency, defaultSymbol }) {
  const quotation = invoice.convertedFromQuotation;
  return (
    <SectionCard title="بيانات الفاتورة">
      <InfoGrid>
        <InfoItem label="المورد">
          <StackedCell main={invoice.supplier?.name ?? "-"} sub={invoice.supplier?.code} />
        </InfoItem>
        <InfoItem label="رقم فاتورة المورد">
          {invoice.supplierInvoiceNumber ? <bdi>{invoice.supplierInvoiceNumber}</bdi> : "—"}
        </InfoItem>
        <InfoItem label="رصيد المورد الآن">
          {supplier ? (
            <div className="flex flex-wrap items-start gap-x-3 gap-y-1">
              <BalanceCell value={supplier.balance} party="supplier" />
              <PageLink to={`/suppliers/${supplier.id}/statement`} className="rounded text-xs font-medium text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-primary/40" fallback={null}>
                كشف الحساب
              </PageLink>
            </div>
          ) : (
            "-"
          )}
        </InfoItem>
        <InfoItem label="تاريخ الفاتورة">{formatDay(invoice.invoiceDate)}</InfoItem>
        <InfoItem label="الفرع">{invoice.branch?.name ?? "-"}</InfoItem>
        <InfoItem label="المخزن">{invoice.warehouse?.name ?? "-"}</InfoItem>
        <InfoItem label="طريقة الدفع">{getLabel(PAYMENT_TYPES, invoice.paymentType)}</InfoItem>
        {invoice.paymentType === "CREDIT" && (
          <InfoItem label="تاريخ الاستحقاق">{invoice.dueDate ? formatDay(invoice.dueDate) : "—"}</InfoItem>
        )}
        <InfoItem label="العملة">
          {invoice.currency ? `${invoice.currency.name} (${invoice.currency.code})` : "-"}
        </InfoItem>
        {!isDefaultCurrency && (
          <InfoItem label="سعر الصرف">
            {/* One LTR run, so it reads "1 USD = 50.50 ج.م" (the symbol stays after the amount). */}
            <span dir="ltr">
              1 {invoice.currency?.code} = {formatMoney4(invoice.exchangeRate)} {defaultSymbol}
            </span>
          </InfoItem>
        )}
        {quotation && (
          <InfoItem label="من عرض السعر">
            <PageLink to={`/purchase-quotations/${quotation.id}`} dir="ltr" className="font-medium text-primary hover:underline">
              {quotation.code}
            </PageLink>
          </InfoItem>
        )}
        <AuditInfo doc={invoice} feminine />
        <InfoItem label="ملاحظات" wide>
          <span className="whitespace-pre-line">{invoice.notes || "—"}</span>
        </InfoItem>
      </InfoGrid>
    </SectionCard>
  );
}

export default InvoiceInfo;
