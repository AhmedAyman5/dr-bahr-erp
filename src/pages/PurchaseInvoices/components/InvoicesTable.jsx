// The table of the invoices list: 6 columns + the row actions (عرض / تعديل); secondary info is stacked under the
// main value (StackedCell). Long texts wrap (max-w-*) so the table fits 1280×720 with the demo data
// (e.g. "شركة القاهرة لمستحضرات التجميل"). rows = one page of invoices (usePaginatedData's items).
import { Link } from "react-router-dom";
import DocumentRowActions from "../../../components/documents/DocumentRowActions";
import DataTable from "../../../components/ui/DataTable";
import StackedCell from "../../../components/ui/StackedCell";
import StatusBadge from "../../../components/ui/StatusBadge";
import { formatDay, formatMoney } from "../../../utils/format";
import { DOCUMENT_STATUSES, PAYMENT_TYPES, getLabel } from "../../../utils/labels";
import { EDITABLE_STATUSES } from "../invoiceForm";

// Under the net total: "نقدي", or "آجل · المتبقي 1,039.00".
function paymentLine(invoice) {
  if (invoice.paymentType !== "CREDIT") return getLabel(PAYMENT_TYPES, invoice.paymentType);
  return (
    <>
      آجل · المتبقي <span dir="ltr">{formatMoney(invoice.remainingAmount)}</span>
    </>
  );
}

const COLUMNS = [
  {
    key: "code",
    label: "رقم الفاتورة",
    render: (row) => (
      <StackedCell
        main={
          <Link to={`/purchase-invoices/${row.id}`} dir="ltr" className="font-medium text-primary hover:underline">
            {row.code}
          </Link>
        }
        sub={
          row.supplierInvoiceNumber ? (
            <span className="block max-w-28 whitespace-normal">
              فاتورة المورد: <bdi>{row.supplierInvoiceNumber}</bdi>
            </span>
          ) : null
        }
      />
    ),
  },
  {
    key: "invoiceDate",
    label: "التاريخ",
    render: (row) => (
      <StackedCell
        main={<span className="whitespace-nowrap">{formatDay(row.invoiceDate)}</span>}
        // Wraps on two lines instead of widening the column ("استحقاق" / "26 ديسمبر 2026").
        sub={row.dueDate ? <span className="block max-w-24 whitespace-normal">استحقاق {formatDay(row.dueDate)}</span> : null}
      />
    ),
  },
  {
    key: "supplier",
    label: "المورد",
    render: (row) => (
      <StackedCell
        main={<span className="block max-w-32 whitespace-normal">{row.supplier?.name ?? "-"}</span>}
        sub={row.supplier?.code}
      />
    ),
  },
  {
    key: "branch",
    label: "الفرع",
    render: (row) => (
      <StackedCell
        main={<span className="block max-w-28 whitespace-normal">{row.branch?.name ?? "-"}</span>}
        sub={<span className="block max-w-28 whitespace-normal">{row.warehouse?.name ?? "-"}</span>}
      />
    ),
  },
  {
    key: "netTotal",
    label: "الصافي",
    render: (row) => (
      <StackedCell
        main={
          <span dir="ltr" className="whitespace-nowrap font-semibold">
            {formatMoney(row.netTotal)} {row.currency?.code}
          </span>
        }
        sub={<span className="block max-w-28 whitespace-normal">{paymentLine(row)}</span>}
      />
    ),
  },
  { key: "status", label: "الحالة", render: (row) => <StatusBadge status={row.status} /> },
];

function renderActions(row) {
  return (
    <DocumentRowActions
      basePath="/purchase-invoices"
      row={row}
      canEdit={EDITABLE_STATUSES.includes(row.status)}
      blockedTitle={`لا يمكن تعديل فاتورة حالتها «${getLabel(DOCUMENT_STATUSES, row.status)}»`}
    />
  );
}

function InvoicesTable({ rows }) {
  return <DataTable columns={COLUMNS} rows={rows} renderActions={renderActions} />;
}

export default InvoicesTable;
