// «التوزيع على الأصناف»: one row per STOCK line of the invoice (a service never takes a share), under the form (the
// live PREVIEW, costAllocation.previewAllocation) and on the details (the server's saved "allocations").
//   الصنف · الكمية (baseQuantity, the primary unit) · نصيب الصنف (landedCost)
//   + once posted: الموجود في المخزن (onHandShare as a percent: not a cost key) · على المخزون (stockCost) ·
//     على تكلفة المبيعات (cogsCost) + a totals row and one line under the table.
// landedCost / stockCost / cogsCost are cost keys: without cost.view (showCost false) their columns, the totals row
// and the line are NOT rendered (product + quantity, + the percent once posted).
// Usage: <AllocationTable rows={rows} showCost={showCost} posted={cost.status !== "DRAFT"} totalAmount={cost.totalAmount} />
import DataTable from "../../../components/ui/DataTable";
import StackedCell from "../../../components/ui/StackedCell";
import { formatMoney, formatQuantity } from "../../../utils/format";
import { centsText, onHandPercent, postedSplit } from "../costAllocation";

const ON_HAND_HINT = "نسبة البضاعة اللي لسه في المخزن وقت الترحيل";

const money = (value, bold) => (
  <span dir="ltr" className={`whitespace-nowrap ${bold ? "font-bold" : ""}`}>
    {formatMoney(value)}
  </span>
);

function buildColumns({ showCost, posted }) {
  const columns = [
    {
      key: "product",
      label: "الصنف",
      render: (row) =>
        row.total ? (
          <span className="font-bold">الإجمالي</span>
        ) : (
          <StackedCell
            main={<span className="block max-w-56 whitespace-normal">{row.product?.name ?? "-"}</span>}
            sub={row.product?.code}
          />
        ),
    },
    {
      key: "baseQuantity",
      label: "الكمية",
      render: (row) => (row.total ? "" : <span dir="ltr">{formatQuantity(row.baseQuantity)}</span>),
    },
  ];
  if (showCost) {
    columns.push({ key: "landedCost", label: "نصيب الصنف", render: (row) => money(row.landedCost, row.total) });
  }
  if (posted) {
    columns.push({
      key: "onHandShare",
      label: (
        <span title={ON_HAND_HINT} className="cursor-help underline decoration-dotted underline-offset-4">
          الموجود في المخزن
        </span>
      ),
      render: (row) => (row.total ? "" : <span dir="ltr">{onHandPercent(row.onHandShare)}</span>),
    });
    if (showCost) {
      columns.push(
        { key: "stockCost", label: "على المخزون", render: (row) => money(row.stockCost, row.total) },
        { key: "cogsCost", label: "على تكلفة المبيعات", render: (row) => money(row.cogsCost, row.total) },
      );
    }
  }
  return columns;
}

// rows: the allocation rows; posted: the 3 columns of the post; totalAmount: the document's total (the server's) for
// the totals row (none = no totals row, e.g. a preview without a valid total).
function AllocationTable({ rows, showCost, posted = false, totalAmount }) {
  const columns = buildColumns({ showCost, posted });
  const split = postedSplit(rows);
  const showTotal = showCost && totalAmount !== undefined && rows.length > 0;
  const tableRows = showTotal
    ? [
        ...rows,
        { id: "total", total: true, landedCost: totalAmount, stockCost: centsText(split.stock), cogsCost: centsText(split.cogs) },
      ]
    : rows;
  return (
    <>
      <DataTable
        columns={columns}
        rows={tableRows}
        dense
        rowClassName={(row) => (row.total ? "bg-slate-50" : "")}
      />
      {posted && showCost && rows.length > 0 && (
        <p className="mt-3 text-sm text-slate-700">
          من إجمالي <bdi dir="ltr">{formatMoney(totalAmount)}</bdi>: <bdi dir="ltr">{formatMoney(centsText(split.stock))}</bdi> على
          المخزون، <bdi dir="ltr">{formatMoney(centsText(split.cogs))}</bdi> على تكلفة المبيعات (بضاعة خرجت قبل الترحيل)
        </p>
      )}
    </>
  );
}

export default AllocationTable;
