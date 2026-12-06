// The "بيانات الفاتورة" card of a sales invoice's details: customer, date, branch / warehouse, payment, currency
// (+ the exchange rate of another currency), the quotation it came from, who did what, notes.
// defaultSymbol = the default currency's symbol (after the exchange rate).
// customer = GET /customer/:id (Week 4: "رصيد العميل الآن"; null = deleted → "-").
import { Link } from "react-router-dom";
import AuditInfo from "../../../components/documents/AuditInfo";
import { InfoGrid, InfoItem } from "../../../components/documents/InfoGrid";
import SectionCard from "../../../components/documents/SectionCard";
import BalanceCell from "../../../components/ui/BalanceCell";
import StackedCell from "../../../components/ui/StackedCell";
import { formatDay, formatMoney4 } from "../../../utils/format";
import { PAYMENT_TYPES, getLabel } from "../../../utils/labels";

function InvoiceInfo({ invoice, customer, isDefaultCurrency, defaultSymbol }) {
  const quotation = invoice.convertedFromQuotation;
  return (
    <SectionCard title="بيانات الفاتورة">
      <InfoGrid>
        <InfoItem label="العميل">
          <StackedCell main={invoice.customer?.name ?? "-"} sub={invoice.customer?.code} />
        </InfoItem>
        <InfoItem label="رصيد العميل الآن">
          {customer ? (
            <div className="flex flex-wrap items-start gap-x-3 gap-y-1">
              <BalanceCell value={customer.balance} party="customer" />
              <Link to={`/customers/${customer.id}/statement`} className="rounded text-xs font-medium text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-primary/40">
                كشف الحساب
              </Link>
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
            <Link to={`/sales-quotations/${quotation.id}`} dir="ltr" className="font-medium text-primary hover:underline">
              {quotation.code}
            </Link>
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
