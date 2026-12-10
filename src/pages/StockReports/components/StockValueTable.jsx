// The قيمة المخزون table (dense, fits 1280): المخزن (+ الفرع) · الصنف (+ الكود) · التصنيف · الكمية (بالوحدة
// الأساسية) · متوسط التكلفة 🔒 · القيمة 🔒 · كارت الصنف. With showCost the rows include a subtotal per warehouse and
// the grand total (stockReportRows.js buildValueRows); without it the two cost columns are NOT rendered.
import AmountCell from "../../../components/ui/AmountCell";
import DataTable from "../../../components/ui/DataTable";
import ItemCardButton from "../../../components/ui/ItemCardButton";
import StackedCell from "../../../components/ui/StackedCell";
import { formatMoney4, formatQuantity } from "../../../utils/format";
import { buildValueRows } from "../stockReportRows";

const QUANTITY_LABEL = (
  <>
    <span className="block">الكمية</span>
    <span className="block text-xs font-normal">(بالوحدة الأساسية)</span>
  </>
);

function renderWarehouse(row, branches) {
  if (row.style === "subtotal") return <span className="font-bold">إجمالي {row.warehouseName}</span>;
  if (row.style === "total") return <span className="font-bold">الإجمالي</span>;
  const branchName = branches.find((branch) => branch.id === row.branchId)?.name;
  return <StackedCell main={row.warehouseName} sub={branchName} />;
}

// A data cell only (the subtotal / total rows leave it empty).
function dataCell(render) {
  return (row) => (row.style ? null : render(row));
}

function StockValueTable({ data, branches, showCost, canOpenItemCard }) {
  const columns = [
    { key: "warehouse", label: "المخزن", render: (row) => renderWarehouse(row, branches) },
    {
      key: "product",
      label: "الصنف",
      render: dataCell((row) => (
        <StackedCell
          main={<span className="block max-w-64 whitespace-normal">{row.productName}</span>}
          sub={<span dir="ltr">{row.productCode}</span>}
        />
      )),
    },
    { key: "categoryName", label: "التصنيف", render: dataCell((row) => row.categoryName ?? "-") },
    {
      key: "quantity",
      label: QUANTITY_LABEL,
      render: dataCell((row) => <span dir="ltr">{formatQuantity(row.quantity)}</span>),
    },
  ];
  if (showCost) {
    columns.push(
      {
        key: "avgCost",
        label: "متوسط التكلفة",
        render: dataCell((row) => <span dir="ltr">{formatMoney4(row.avgCost)}</span>),
      },
      {
        key: "stockValue",
        label: "قيمة المخزون",
        render: (row) => <AmountCell value={row.stockValue} total={Boolean(row.style)} />,
      },
    );
  }

  function renderActions(row) {
    if (row.style) return null;
    return (
      <ItemCardButton
        productId={row.productId}
        warehouseId={row.warehouseId}
        label={`كارت الصنف — ${row.productName} — ${row.warehouseName}`}
      />
    );
  }

  return (
    <DataTable
      columns={columns}
      rows={buildValueRows(data, showCost)}
      rowKey="rowId"
      dense
      rowClassName={(row) => (row.style ? "bg-slate-50 font-semibold" : "")}
      renderActions={canOpenItemCard ? renderActions : undefined}
      actionsLabel="كارت الصنف"
    />
  );
}

export default StockValueTable;
