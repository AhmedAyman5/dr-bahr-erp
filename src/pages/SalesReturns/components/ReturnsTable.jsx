// The table of the sales returns list: 6 columns + the row actions (عرض / تعديل); secondary info is stacked under the
// main value (StackedCell). Long texts wrap. rows = one page of returns (usePaginatedData's items).
// الصافي: no currency code (returns store none; the amounts are in the invoice's currency — week3flow §6 CONTEXT).
import { Link } from "react-router-dom";
import DocumentRowActions from "../../../components/documents/DocumentRowActions";
import DamagedBadge from "../../../components/ui/DamagedBadge";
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
          <Link to={`/sales-returns/${row.id}`} dir="ltr" className="font-medium text-primary hover:underline">
            {row.code}
          </Link>
        }
        sub={
          row.salesInvoice ? (
            <>
              فاتورة{" "}
              <PageLink
                to={`/sales-invoices/${row.salesInvoice.id}`}
                dir="ltr"
                className="font-medium text-primary hover:underline"
              >
                {row.salesInvoice.code}
              </PageLink>
            </>
          ) : null
        }
      />
    ),
  },
  {
    key: "returnDate",
    label: "التاريخ",
    render: (row) => <span className="whitespace-nowrap">{formatDay(row.returnDate)}</span>,
  },
  {
    key: "customer",
    label: "العميل",
    render: (row) => (
      <StackedCell
        main={<span className="block max-w-32 whitespace-normal">{row.customer?.name ?? "-"}</span>}
        sub={`عدد البنود: ${row._count?.lines ?? 0}`}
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
              مردود <span dir="ltr">{formatMoney(row.refundAmount)}</span>
            </>
          ) : null
        }
      />
    ),
  },
  {
    key: "status",
    label: "الحالة",
    // Week 8 (0.8): a return whose goods came back damaged (condition DAMAGED) → «تالف» under the status.
    render: (row) => (
      <StackedCell
        main={<StatusBadge status={row.status} />}
        sub={row.condition === "DAMAGED" ? <DamagedBadge title="البضاعة رجعت تالفة ودخلت مخزن التالف" /> : null}
      />
    ),
  },
];

function renderActions(row) {
  return (
    <DocumentRowActions
      basePath="/sales-returns"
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
