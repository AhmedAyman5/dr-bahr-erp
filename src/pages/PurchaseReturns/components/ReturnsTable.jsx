// The table of the returns list: 6 columns + the row actions (عرض / تعديل); secondary info is stacked under the
// main value (StackedCell). Long texts wrap. rows = one page of returns (usePaginatedData's items).
// الصافي: no currency code (returns store none; a linked one is in its invoice's currency — question for Mazen).
import { Link } from "react-router-dom";
import DocumentRowActions from "../../../components/documents/DocumentRowActions";
import DataTable from "../../../components/ui/DataTable";
import PageLink from "../../../components/ui/PageLink";
import StackedCell from "../../../components/ui/StackedCell";
import StatusBadge from "../../../components/ui/StatusBadge";
import { formatDay, formatMoney } from "../../../utils/format";
import { DOCUMENT_STATUSES, getLabel } from "../../../utils/labels";
import { EDITABLE_STATUSES } from "../returnForm";

const COLUMNS = [
  {
    key: "code",
    label: "رقم المرتجع",
    render: (row) => (
      <StackedCell
        main={
          <Link to={`/purchase-returns/${row.id}`} dir="ltr" className="font-medium text-primary hover:underline">
            {row.code}
          </Link>
        }
        sub={`عدد البنود: ${row._count?.lines ?? 0}`}
      />
    ),
  },
  {
    key: "returnDate",
    label: "التاريخ",
    render: (row) => <span className="whitespace-nowrap">{formatDay(row.returnDate)}</span>,
  },
  {
    key: "supplier",
    label: "المورد",
    render: (row) => (
      <StackedCell
        main={<span className="block max-w-32 whitespace-normal">{row.supplier?.name ?? "-"}</span>}
        sub={
          row.purchaseInvoice ? (
            <PageLink
              to={`/purchase-invoices/${row.purchaseInvoice.id}`}
              dir="ltr"
              className="font-medium text-primary hover:underline"
            >
              {row.purchaseInvoice.code}
            </PageLink>
          ) : (
            "بدون فاتورة"
          )
        }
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
            {formatMoney(row.netTotal)}
          </span>
        }
        sub={
          Number(row.refundAmount) > 0 ? (
            <>
              مسترد <span dir="ltr">{formatMoney(row.refundAmount)}</span>
            </>
          ) : null
        }
      />
    ),
  },
  { key: "status", label: "الحالة", render: (row) => <StatusBadge status={row.status} /> },
];

function renderActions(row) {
  return (
    <DocumentRowActions
      basePath="/purchase-returns"
      row={row}
      canEdit={EDITABLE_STATUSES.includes(row.status)}
      blockedTitle={`لا يمكن تعديل مرتجع حالته «${getLabel(DOCUMENT_STATUSES, row.status)}»`}
    />
  );
}

function ReturnsTable({ rows }) {
  return <DataTable columns={COLUMNS} rows={rows} renderActions={renderActions} />;
}

export default ReturnsTable;
