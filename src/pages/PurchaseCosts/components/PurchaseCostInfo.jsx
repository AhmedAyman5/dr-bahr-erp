// The cards of a purchase cost's details: «البيانات» (number, date, the invoice → its page + the goods' supplier,
// branch / warehouse, طريقة التوزيع, المدفوع: «اتدفع من» → the cash account's ledger, or «آجل» → the supplier's
// statement, الإجمالي, المرجع, who did what, ملاحظات) and «البنود» (النوع · المبلغ · ملاحظة).
import AuditInfo from "../../../components/documents/AuditInfo";
import { InfoGrid, InfoItem } from "../../../components/documents/InfoGrid";
import SectionCard from "../../../components/documents/SectionCard";
import DataTable from "../../../components/ui/DataTable";
import PageLink from "../../../components/ui/PageLink";
import { formatDay, formatMoney } from "../../../utils/format";
import { ALLOCATION_METHODS, PURCHASE_COST_TYPES, getLabel } from "../../../utils/labels";

function PaidBy({ cost }) {
  if (cost.supplier) {
    return (
      <>
        <span className="text-slate-500">آجل: </span>
        <PageLink to={`/suppliers/${cost.supplierId}/statement`} title="كشف الحساب">
          {cost.supplier.name}
        </PageLink>
      </>
    );
  }
  if (!cost.cashAccount) return "-";
  return (
    <PageLink to={`/accounts/${cost.cashAccountId}/ledger`} title="كشف الحساب">
      {cost.cashAccount.code} — {cost.cashAccount.name}
    </PageLink>
  );
}

const LINE_COLUMNS = [
  { key: "type", label: "النوع", render: (line) => getLabel(PURCHASE_COST_TYPES, line.type) },
  {
    key: "amount",
    label: "المبلغ",
    render: (line) => (
      <span dir="ltr" className="font-semibold">
        {formatMoney(line.amount)}
      </span>
    ),
  },
  {
    key: "notes",
    label: "ملاحظة",
    render: (line) => <span className="block max-w-96 whitespace-normal">{line.notes || "-"}</span>,
  },
];

export function PurchaseCostInfo({ cost }) {
  const invoice = cost.purchaseInvoice;
  return (
    <SectionCard title="البيانات">
      <InfoGrid>
        <InfoItem label="رقم المستند">
          <span dir="ltr">{cost.code}</span>
        </InfoItem>
        <InfoItem label="التاريخ">{formatDay(cost.costDate)}</InfoItem>
        <InfoItem label="الإجمالي">
          <span dir="ltr" className="text-lg font-bold">
            {formatMoney(cost.totalAmount)}
          </span>
        </InfoItem>
        <InfoItem label="فاتورة الشراء">
          {invoice ? (
            <PageLink to={`/purchase-invoices/${cost.purchaseInvoiceId}`} dir="ltr">
              {invoice.code}
            </PageLink>
          ) : (
            "-"
          )}
        </InfoItem>
        <InfoItem label="مورد البضاعة">{invoice?.supplier?.name ?? "-"}</InfoItem>
        <InfoItem label="الفرع / المخزن">
          {cost.branch?.name ?? "-"} — {cost.warehouse?.name ?? "-"}
        </InfoItem>
        <InfoItem label="طريقة التوزيع">{getLabel(ALLOCATION_METHODS, cost.allocationMethod)}</InfoItem>
        <InfoItem label={cost.supplier ? "الدفع" : "اتدفع من"}>
          <PaidBy cost={cost} />
        </InfoItem>
        <InfoItem label="المرجع">{cost.reference || "-"}</InfoItem>
        <AuditInfo doc={cost} feminine />
        <InfoItem label="ملاحظات" wide>
          <span className="whitespace-pre-line">{cost.notes || "-"}</span>
        </InfoItem>
      </InfoGrid>
    </SectionCard>
  );
}

export function PurchaseCostLines({ cost }) {
  return (
    <SectionCard title="البنود">
      <DataTable columns={LINE_COLUMNS} rows={cost.lines ?? []} />
      <p className="mt-3 text-sm text-slate-700">
        الإجمالي:{" "}
        <bdi dir="ltr" className="font-bold text-slate-900">
          {formatMoney(cost.totalAmount)}
        </bdi>
      </p>
    </SectionCard>
  );
}
