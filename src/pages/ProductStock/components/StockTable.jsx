// The stock table of ONE warehouse (pages/ProductStock): the columns (quantity with a "below the reorder limit" badge,
// the average cost) and the row actions كارت الصنف · تسوية الرصيد · إزالة من المخزن.
// <StockTable rows={filteredStock} inventoryId={activeId} onAdjust={openEdit} onRemove={setRecordToRemove} />
import { ClipboardList, SlidersHorizontal, Trash2 } from "lucide-react";
import Button from "../../../components/ui/Button";
import DataTable from "../../../components/ui/DataTable";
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

const COLUMNS = [
  { key: "productCode", label: "كود الصنف", render: (row) => row.product?.code ?? "-" },
  { key: "productName", label: "الصنف", render: (row) => row.product?.name ?? "-" },
  { key: "category", label: "التصنيف", render: (row) => row.product?.category?.name ?? "-" },
  { key: "unit", label: "الوحدة", render: (row) => row.product?.primaryItemUnit?.name ?? "-" },
  { key: "quantity", label: "الكمية", render: renderQuantity },
  // Week 2: the weighted average cost of one unit (purchases change it, stock out does not).
  { key: "costPrice", label: "متوسط التكلفة", render: (row) => renderNumber(row.costPrice) },
];

function StockTable({ rows, inventoryId, onAdjust, onRemove }) {
  return (
    <DataTable
      columns={COLUMNS}
      rows={rows}
      renderActions={(record) => (
        <>
          {/* Every movement of this product in this warehouse (pages/ItemCard). */}
          <Button
            variant="ghost"
            size="icon"
            to={`/item-card?product=${record.productId}&inventory=${inventoryId}`}
            title="كارت الصنف"
            aria-label={`كارت الصنف: ${record.product?.name}`}
          >
            <ClipboardList size={16} />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            title="تسوية الرصيد"
            aria-label={`تسوية رصيد ${record.product?.name}`}
            onClick={() => onAdjust(record)}
          >
            <SlidersHorizontal size={16} />
          </Button>
          <Button
            variant="danger-ghost"
            size="icon"
            title="إزالة من المخزن"
            aria-label={`إزالة ${record.product?.name}`}
            onClick={() => onRemove(record)}
          >
            <Trash2 size={16} />
          </Button>
        </>
      )}
    />
  );
}

export default StockTable;
