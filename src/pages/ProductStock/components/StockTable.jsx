// The stock table of ONE warehouse (pages/ProductStock): the columns (quantity with a "below the reorder limit" badge,
// the average cost) and the row actions كارت الصنف · تسوية الرصيد · السجل · إزالة من المخزن.
// <StockTable rows={filteredStock} inventoryId={activeId} onAdjust={openEdit} onRemove={setRecordToRemove} />
// onAdjust / onRemove = null → not shown (no stock.adjust); كارت الصنف / السجل hide themselves (Button `to`).
// showCost false (no cost.view: the server leaves costPrice out) → no متوسط التكلفة column.
import { SlidersHorizontal, Trash2 } from "lucide-react";
import AuditLogButton from "../../../components/documents/AuditLogButton";
import Button from "../../../components/ui/Button";
import DataTable from "../../../components/ui/DataTable";
import ItemCardButton from "../../../components/ui/ItemCardButton";
import StackedCell from "../../../components/ui/StackedCell";
import { formatMoney } from "../../../utils/format";

// Quantity and cost are Decimal(18,4): at least 2, at most 4 decimals.
function renderNumber(value) {
  return <span dir="ltr">{formatMoney(value, { maxDecimals: 4 })}</span>;
}

// Low stock: the product has a reorder limit (> 0) and the quantity is at or below it.
function isLowStock(record) {
  const reorderLimit = Number(record.product?.reorderLimit);
  return reorderLimit > 0 && Number(record.quantity) <= reorderLimit;
}

function renderQuantity(record) {
  return (
    <div className="flex items-center gap-2">
      {renderNumber(record.quantity)}
      {isLowStock(record) && (
        <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700">
          أقل من حد الطلب
        </span>
      )}
    </div>
  );
}

// The category is stacked under the product name (StackedCell): with the 5 row actions the table fits 1280px.
const COLUMNS = [
  { key: "productCode", label: "كود الصنف", render: (row) => row.product?.code ?? "-" },
  {
    key: "productName",
    label: "الصنف",
    render: (row) => (
      <StackedCell
        main={<span className="block max-w-56 whitespace-normal">{row.product?.name ?? "-"}</span>}
        sub={row.product?.category?.name}
      />
    ),
  },
  { key: "unit", label: "الوحدة", render: (row) => row.product?.primaryItemUnit?.name ?? "-" },
  { key: "quantity", label: "الكمية", render: renderQuantity },
  // Week 2: the weighted average cost of one unit (purchases change it, stock out does not).
  { key: "costPrice", label: "متوسط التكلفة", render: (row) => renderNumber(row.costPrice) },
];

function StockTable({ rows, inventoryId, onAdjust, onRemove, showCost }) {
  const columns = showCost ? COLUMNS : COLUMNS.filter((column) => column.key !== "costPrice");
  return (
    <DataTable
      columns={columns}
      rows={rows}
      renderActions={(record) => (
        <>
          {/* Every movement of this product in this warehouse (pages/ItemCard). */}
          <ItemCardButton
            productId={record.productId}
            warehouseId={inventoryId}
            label={`كارت الصنف: ${record.product?.name}`}
          />
          {onAdjust && (
            <Button
              variant="ghost"
              size="icon"
              title="تسوية الرصيد"
              aria-label={`تسوية رصيد ${record.product?.name}`}
              onClick={() => onAdjust(record)}
            >
              <SlidersHorizontal size={16} />
            </Button>
          )}
          {/* ProductInventory lines: entityCode = the product's code (audit.txt). */}
          <AuditLogButton
            entityType="ProductInventory"
            record={record}
            entityCode={record.product?.code}
            icon
            label={`السجل — ${record.product?.name}`}
          />
          {onRemove && (
            <Button
              variant="danger-ghost"
              size="icon"
              title="إزالة من المخزن"
              aria-label={`إزالة ${record.product?.name}`}
              onClick={() => onRemove(record)}
            >
              <Trash2 size={16} />
            </Button>
          )}
        </>
      )}
    />
  );
}

export default StockTable;
