// The "بيانات المرتجع" card of a sales return's details: customer, the original invoice (a link), date, branch /
// حالة البضاعة (Week 8) / warehouse (the server's: a DAMAGED return's = the damaged-goods warehouse), currency (the
// invoice's), reason, the refund, the cost of the goods that came back (POSTED / CANCELLED only, set by the server on
// post, in the default currency), who did what, notes.
// currency = the invoice's currency or null; defaultSymbol = the default currency's symbol (the cost).
// Without cost.view (canViewCost) the server leaves totalCost out: no "تكلفة البضاعة الراجعة".
import AuditInfo from "../../../components/documents/AuditInfo";
import { InfoGrid, InfoItem } from "../../../components/documents/InfoGrid";
import SectionCard from "../../../components/documents/SectionCard";
import DamagedBadge from "../../../components/ui/DamagedBadge";
import PageLink from "../../../components/ui/PageLink";
import StackedCell from "../../../components/ui/StackedCell";
import useSessionUser from "../../../hooks/useSessionUser";
import { formatDay, formatMoney } from "../../../utils/format";
import { RETURN_CONDITIONS, getLabel } from "../../../utils/labels";
import { canViewCost } from "../../../utils/permissions";

function ReturnInfo({ ret, currency, defaultSymbol }) {
  const invoice = ret.salesInvoice;
  const showCost = canViewCost(useSessionUser());
  const hasCost = showCost && (ret.status === "POSTED" || ret.status === "CANCELLED");
  return (
    <SectionCard title="بيانات المرتجع">
      <InfoGrid>
        <InfoItem label="العميل">
          <StackedCell main={ret.customer?.name ?? "-"} sub={ret.customer?.code} />
        </InfoItem>
        <InfoItem label="فاتورة البيع">
          {invoice ? (
            <StackedCell
              main={
                <PageLink to={`/sales-invoices/${invoice.id}`} dir="ltr" className="font-medium text-primary hover:underline">
                  {invoice.code}
                </PageLink>
              }
              sub={formatDay(invoice.invoiceDate)}
            />
          ) : (
            "-"
          )}
        </InfoItem>
        <InfoItem label="تاريخ المرتجع">{formatDay(ret.returnDate)}</InfoItem>
        <InfoItem label="الفرع">{ret.branch?.name ?? "-"}</InfoItem>
        {/* Week 8 (0.8): the condition + the warehouse the SERVER chose (DAMAGED → the branch's damaged warehouse). */}
        <InfoItem label="حالة البضاعة">
          {ret.condition === "DAMAGED" ? (
            <DamagedBadge title="البضاعة رجعت تالفة ودخلت مخزن التالف" />
          ) : (
            getLabel(RETURN_CONDITIONS, "SOUND")
          )}
        </InfoItem>
        <InfoItem label="المخزن">{ret.warehouse?.name ?? "-"}</InfoItem>
        <InfoItem label="العملة">{currency ? `${currency.name} (${currency.code})` : "-"}</InfoItem>
        <InfoItem label="سبب الإرجاع">{ret.reason || "—"}</InfoItem>
        <InfoItem label="المبلغ المردود للعميل">
          <span dir="ltr">{formatMoney(ret.refundAmount)}</span>
        </InfoItem>
        {hasCost && (
          <InfoItem label="تكلفة البضاعة الراجعة">
            <span className="font-semibold">
              <span dir="ltr">{formatMoney(ret.totalCost)}</span> {defaultSymbol}
            </span>
          </InfoItem>
        )}
        <AuditInfo doc={ret} />
        <InfoItem label="ملاحظات" wide>
          <span className="whitespace-pre-line">{ret.notes || "—"}</span>
        </InfoItem>
      </InfoGrid>
    </SectionCard>
  );
}

export default ReturnInfo;
