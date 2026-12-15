// The table of the stock movements list (pages/StockMovements): 6 columns + كارت الصنف, secondary info stacked
// under the main value (StackedCell); long names / reasons wrap so it fits 1280×720.
// <MovementsTable rows={items} showCost={canViewCost(user)} />
// showCost false (no cost.view: the server leaves unitCost / totalCost out) → the quantity without its cost line.
import DataTable from "../../../components/ui/DataTable";
import ItemCardButton from "../../../components/ui/ItemCardButton";
import MovementTypeBadge from "../../../components/ui/MovementTypeBadge";
import SourceDocumentLink from "../../../components/ui/SourceDocumentLink";
import StackedCell from "../../../components/ui/StackedCell";
import { formatDate, formatMoney, formatMoney4, formatQuantity, formatTime } from "../../../utils/format";
import { VALUE_ONLY_TYPES, getMovementReason } from "../../../utils/labels";

// Signed quantity: +120 green (in), -24 red (out), with "× unit cost = total cost" under it.
// 0 = only the cost changed: "تعديل تكلفة" with the new cost under it.
// Costs per piece have up to 4 decimals; totals are money (2 decimals).
// showCost false (no cost.view: the server leaves unitCost / totalCost out) → the quantity alone, no cost line.
// «مصاريف شراء» / «إلغاء مصاريف شراء» (Week 10): no quantity at all (the balance doesn't move), the value (±) and the
// new average instead; without cost.view (both are cost keys) the cell stays empty.
function renderQuantity(movement, showCost) {
  if (VALUE_ONLY_TYPES.includes(movement.type)) {
    if (!showCost) return "";
    const value = Number(movement.totalCost);
    return (
      <StackedCell
        main={
          <span className={`font-semibold ${value < 0 ? "text-red-700" : "text-green-700"}`}>
            القيمة <bdi dir="ltr">{`${value > 0 ? "+" : ""}${formatMoney(movement.totalCost)}`}</bdi>
          </span>
        }
        sub={
          <>
            المتوسط الجديد: <span dir="ltr">{formatMoney4(movement.avgCostAfter)}</span>
          </>
        }
      />
    );
  }
  const quantity = Number(movement.quantity);
  if (quantity === 0) {
    return (
      <StackedCell
        main={<span className="text-slate-500">تعديل تكلفة</span>}
        sub={
          showCost && (
            <>
              التكلفة الجديدة: <span dir="ltr">{formatMoney4(movement.unitCost)}</span>
            </>
          )
        }
      />
    );
  }
  const color = quantity > 0 ? "text-green-700" : "text-red-700";
  return (
    <StackedCell
      main={
        <span dir="ltr" className={`font-semibold ${color}`}>
          {formatQuantity(movement.quantity, { signed: true })}
        </span>
      }
      sub={
        showCost && (
          <span dir="ltr">{`× ${formatMoney4(movement.unitCost)} = ${formatMoney(movement.totalCost)}`}</span>
        )
      }
    />
  );
}

// Under the type badge: the document number (documents: a link to a purchase invoice) and / or the reason
// (تسوية), when there is one. They describe the same thing (what caused the movement); a movement has one or the other.
function renderType(movement) {
  const hasDocument = Boolean(movement.sourceCode);
  const reason = getMovementReason(movement);
  const sub =
    hasDocument || reason ? (
      <span className="block max-w-28 whitespace-normal">
        {hasDocument && <SourceDocumentLink movement={movement} />}
        {hasDocument && reason && " · "}
        {reason}
      </span>
    ) : null;
  return (
    <StackedCell main={<MovementTypeBadge type={movement.type} sourceType={movement.sourceType} />} sub={sub} />
  );
}

// 6 columns (+ the row action) that fit the screen: secondary info is stacked under the main value
// (StackedCell). Long names / reasons wrap instead of widening the table.
const COLUMNS = [
  {
    key: "movementDate",
    label: "التاريخ",
    // The day, then the time + the user under it.
    render: (row) => (
      <StackedCell
        main={<span className="whitespace-nowrap">{formatDate(row.movementDate)}</span>}
        sub={`${formatTime(row.movementDate)} · بواسطة ${row.createdByUser?.username ?? "-"}`}
      />
    ),
  },
  {
    key: "product",
    label: "الصنف",
    render: (row) => (
      <StackedCell
        main={<span className="block max-w-40 whitespace-normal">{row.product?.name ?? "-"}</span>}
        sub={row.product?.code}
      />
    ),
  },
  {
    key: "warehouse",
    label: "المخزن",
    render: (row) => <span className="block max-w-28 whitespace-normal">{row.warehouse?.name ?? "-"}</span>,
  },
  { key: "type", label: "نوع الحركة", render: renderType },
  { key: "quantity", label: "الكمية" }, // render: in MovementsTable (it depends on showCost)
  {
    key: "balanceAfter",
    // The numbers are short: the long header wraps on two lines instead of widening the column.
    label: <span className="inline-block max-w-20 whitespace-normal">الرصيد بعد الحركة</span>,
    render: (row) => <span dir="ltr">{formatQuantity(row.balanceAfter)}</span>,
  },
];

function MovementsTable({ rows, showCost }) {
  // The quantity cell shows the cost line only with cost.view.
  const columns = COLUMNS.map((column) =>
    column.key === "quantity" ? { ...column, render: (row) => renderQuantity(row, showCost) } : column,
  );
  return (
    <DataTable
      columns={columns}
      rows={rows}
      renderActions={(movement) => (
        <ItemCardButton
          productId={movement.productId}
          warehouseId={movement.warehouseId}
          label={`كارت الصنف: ${movement.product?.name ?? ""}`}
        />
      )}
    />
  );
}

export default MovementsTable;
