// The "بيانات الأمر" card of a maintenance order's details: the device, the customer, the warranty (the server's
// underWarranty + «الضمان لحد»), the sales invoice and the charge invoice (links), the technician, the dates, the
// result, the journal entry, who did what, then الشكوى / التشخيص / ملاحظات. Every number is the server's (daysOpen too).
import AuditInfo from "../../../components/documents/AuditInfo";
import { InfoGrid, InfoItem } from "../../../components/documents/InfoGrid";
import SectionCard from "../../../components/documents/SectionCard";
import PageLink from "../../../components/ui/PageLink";
import StatusBadge from "../../../components/ui/StatusBadge";
import { formatCount, formatDay, formatMoney } from "../../../utils/format";
import { DOCUMENT_STATUSES, MAINTENANCE_RESULTS, getLabel } from "../../../utils/labels";
import { OPEN_STATUSES } from "../maintenanceHelpers";
import WarrantyBadge from "./WarrantyBadge";

const LINK_CLASSES = "rounded font-medium text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-primary/40";

// A linked sales invoice: its number (a link) + its date / net total.
function InvoiceLink({ invoice }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <PageLink to={`/sales-invoices/${invoice.id}`} dir="ltr" className={LINK_CLASSES}>
        {invoice.code}
      </PageLink>
      <span className="text-xs text-slate-500">
        {formatDay(invoice.invoiceDate)} · <span dir="ltr">{formatMoney(invoice.netTotal)}</span>
      </span>
      {invoice.status !== "POSTED" && <StatusBadge status={invoice.status} labels={DOCUMENT_STATUSES} />}
    </span>
  );
}

function MaintenanceInfo({ order }) {
  const open = OPEN_STATUSES.includes(order.status);
  return (
    <SectionCard title="بيانات الأمر">
      <InfoGrid>
        <InfoItem label="رقم الأمر">
          <span dir="ltr">{order.code}</span>
        </InfoItem>
        <InfoItem label="تاريخ الاستلام">{formatDay(order.receivedDate)}</InfoItem>
        <InfoItem label="الفرع">{order.branch?.name ?? "-"}</InfoItem>
        <InfoItem label="العميل">
          <PageLink to={`/customers/${order.customerId}/statement`} title="كشف حساب العميل">
            {order.customer?.name ?? "-"}
          </PageLink>
        </InfoItem>
        <InfoItem label="الجهاز">
          {order.product?.name ?? "-"}
          {order.product?.code && <span className="ms-2 text-xs text-slate-500">{order.product.code}</span>}
        </InfoItem>
        <InfoItem label="الرقم التسلسلي">
          {order.serialNumber ? <span dir="ltr">{order.serialNumber}</span> : "-"}
        </InfoItem>
        <InfoItem label="الضمان">
          <span className="inline-flex flex-wrap items-center gap-2">
            <WarrantyBadge underWarranty={order.underWarranty} />
            {order.warrantyUntil && <span>الضمان لحد {formatDay(order.warrantyUntil)}</span>}
          </span>
        </InfoItem>
        <InfoItem label="فاتورة البيع">
          {order.salesInvoice ? <InvoiceLink invoice={order.salesInvoice} /> : <span className="text-slate-500">من غير فاتورة</span>}
        </InfoItem>
        {(order.chargeInvoice || !order.underWarranty) && (
          <InfoItem label="فاتورة الأجرة">
            {order.chargeInvoice ? <InvoiceLink invoice={order.chargeInvoice} /> : <span className="text-slate-500">لسه مش مربوطة</span>}
          </InfoItem>
        )}
        <InfoItem label="الفني">{order.technician?.fullName ?? "-"}</InfoItem>
        <InfoItem label="التاريخ المتوقع">{order.expectedDate ? formatDay(order.expectedDate) : "-"}</InfoItem>
        <InfoItem label={open ? "عندنا من" : "فضل عندنا"}>{formatCount(order.daysOpen, "يوم", "أيام")}</InfoItem>
        {order.deliveredDate && <InfoItem label="تاريخ التسليم">{formatDay(order.deliveredDate)}</InfoItem>}
        <InfoItem label="النتيجة">{order.result ? getLabel(MAINTENANCE_RESULTS, order.result) : "-"}</InfoItem>
        <InfoItem label="القيد">
          {order.journalEntry ? (
            <PageLink to={`/journal-entries/${order.journalEntry.id}`} dir="ltr" className={LINK_CLASSES}>
              {order.journalEntry.code}
            </PageLink>
          ) : (
            <span className="text-slate-500">
              {order.underWarranty && !order.deliveredDate ? "بيتعمل مع التسليم لو فيه قطع غيار" : "مفيش قيد"}
            </span>
          )}
        </InfoItem>
        <AuditInfo doc={order} />
        {order.deliveredByUser && (
          <InfoItem label="سلّمه">
            <bdi>{order.deliveredByUser.username}</bdi>
          </InfoItem>
        )}
        <InfoItem label="الشكوى" wide>
          <span className="whitespace-pre-line">{order.complaint}</span>
        </InfoItem>
        <InfoItem label="التشخيص" wide>
          <span className="whitespace-pre-line">{order.diagnosis || "-"}</span>
        </InfoItem>
        <InfoItem label="ملاحظات" wide>
          <span className="whitespace-pre-line">{order.notes || "-"}</span>
        </InfoItem>
      </InfoGrid>
    </SectionCard>
  );
}

export default MaintenanceInfo;
