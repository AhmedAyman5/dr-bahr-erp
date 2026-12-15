// The table of the purchase costs list (week10flow §10): الرقم · التاريخ · فاتورة الشراء (+ the goods' supplier under
// it) · المدفوع (the cash account, or «آجل: <المورد>») · الإجمالي · الحالة, + the row actions عرض · تعديل (DRAFT) ·
// حذف (DRAFT, the page asks first; hidden without purchase-costs.create).
// The list item has purchaseInvoice { id, code } only (no supplier): invoiceSuppliers = Map(invoice id → supplier
// name) from the page's invoice list (the newest 100 POSTED); an invoice outside it → no second line.
import { Link } from "react-router-dom";
import { Trash2 } from "lucide-react";
import DocumentRowActions from "../../../components/documents/DocumentRowActions";
import Button from "../../../components/ui/Button";
import DataTable from "../../../components/ui/DataTable";
import PageLink from "../../../components/ui/PageLink";
import StackedCell from "../../../components/ui/StackedCell";
import StatusBadge from "../../../components/ui/StatusBadge";
import { formatDay, formatMoney } from "../../../utils/format";
import { DOCUMENT_STATUSES, getLabel } from "../../../utils/labels";

function buildColumns(invoiceSuppliers) {
  return [
    {
      key: "code",
      label: "الرقم",
      render: (row) => (
        <Link to={`/purchase-costs/${row.id}`} dir="ltr" className="whitespace-nowrap font-medium text-primary hover:underline">
          {row.code}
        </Link>
      ),
    },
    { key: "costDate", label: "التاريخ", render: (row) => <span className="whitespace-nowrap">{formatDay(row.costDate)}</span> },
    {
      key: "invoice",
      label: "فاتورة الشراء",
      render: (row) => (
        <StackedCell
          main={
            row.purchaseInvoice ? (
              <PageLink to={`/purchase-invoices/${row.purchaseInvoiceId}`} dir="ltr">
                {row.purchaseInvoice.code}
              </PageLink>
            ) : (
              "-"
            )
          }
          sub={invoiceSuppliers.get(row.purchaseInvoiceId)}
        />
      ),
    },
    {
      key: "paid",
      label: "المدفوع",
      render: (row) => (
        <span className="block max-w-48 whitespace-normal">
          {row.supplier ? `آجل: ${row.supplier.name}` : (row.cashAccount?.name ?? "-")}
        </span>
      ),
    },
    {
      key: "totalAmount",
      label: "الإجمالي",
      render: (row) => (
        <span dir="ltr" className="whitespace-nowrap font-semibold">
          {formatMoney(row.totalAmount)}
        </span>
      ),
    },
    { key: "status", label: "الحالة", render: (row) => <StatusBadge status={row.status} /> },
  ];
}

// onDelete(row) → the page asks (ConfirmDialog) and deletes; null = no delete button (no permission).
function PurchaseCostsTable({ rows, invoiceSuppliers, onDelete }) {
  function renderActions(row) {
    const isDraft = row.status === "DRAFT";
    const statusLabel = getLabel(DOCUMENT_STATUSES, row.status);
    return (
      <>
        <DocumentRowActions
          basePath="/purchase-costs"
          row={row}
          canEdit={isDraft}
          blockedTitle={`لا يمكن تعديل مصاريف شراء حالتها «${statusLabel}»`}
        />
        {onDelete &&
          (isDraft ? (
            <Button variant="danger-ghost" size="icon" title="حذف" aria-label={`حذف ${row.code}`} onClick={() => onDelete(row)}>
              <Trash2 size={16} />
            </Button>
          ) : (
            <span title={`لا يمكن حذف مصاريف شراء حالتها «${statusLabel}»`}>
              <Button variant="danger-ghost" size="icon" disabled aria-label={`حذف ${row.code}`}>
                <Trash2 size={16} />
              </Button>
            </span>
          ))}
      </>
    );
  }

  return <DataTable columns={buildColumns(invoiceSuppliers)} rows={rows} renderActions={renderActions} />;
}

export default PurchaseCostsTable;
