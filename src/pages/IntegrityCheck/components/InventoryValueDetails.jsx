// INVENTORY_VALUE: per warehouse رصيد حساب المخزون (ledger) · قيمة البضاعة (stockValue) · الفرق (ledger − stock value,
// signed) + a "الإجمالي" row from details.total (ALWAYS shown). Every number is the server's.
// قيمة البضاعة is a hidden cost key (Week 6, FRONTEND_WEEK6_READ_FIRST 0.3): its column is rendered only with
// cost.view (canViewCost, never "is the key in the answer"); ledger + difference always stay.
// The accountant opens this check to find the DIFFERENCES, so by default only the warehouses whose difference is not
// zero show (the server's 2-decimal string, no float math), largest absolute difference first, without an inner
// scroll; none → a green "كل المخازن مطابقة ✓". A ghost button switches to every warehouse (server order) in a
// max-height scroll box (there can be over a thousand): it never widens the page.
import { useState } from "react";
import AmountCell from "../../../components/ui/AmountCell";
import Button from "../../../components/ui/Button";
import DataTable from "../../../components/ui/DataTable";
import useSessionUser from "../../../hooks/useSessionUser";
import { formatNumber } from "../../../utils/format";
import { canViewCost } from "../../../utils/permissions";

// "0.00" / "-0.00" / "0" → zero (compared as text).
function isZeroAmount(value) {
  return /^-?0*(\.0*)?$/.test(String(value ?? "0").trim());
}

// Compares two amount strings by their absolute value, largest first (as text: integer digits, then the rest).
function compareAbsDesc(a, b) {
  const [aInt, aDec = ""] = String(a).replace("-", "").split(".");
  const [bInt, bDec = ""] = String(b).replace("-", "").split(".");
  const aWhole = aInt.replace(/^0+/, "");
  const bWhole = bInt.replace(/^0+/, "");
  if (aWhole.length !== bWhole.length) return bWhole.length - aWhole.length;
  const aText = aWhole + aDec.padEnd(4, "0");
  const bText = bWhole + bDec.padEnd(4, "0");
  if (aText === bText) return 0;
  return aText < bText ? 1 : -1;
}

// The "كل المخازن مطابقة" row has no amounts.
function renderMoney(key) {
  return (row) => (row.rowType === "allMatch" ? null : <AmountCell value={row[key]} total={row.rowType === "total"} />);
}

function renderName(row) {
  if (row.rowType === "total") return <span className="font-bold">الإجمالي</span>;
  if (row.rowType === "allMatch") return <span className="font-medium text-green-700">كل المخازن مطابقة ✓</span>;
  return <span className="block max-w-72 whitespace-normal">{row.name}</span>;
}

const COLUMNS = [
  { key: "name", label: "المخزن", render: renderName },
  { key: "ledger", label: "رصيد حساب المخزون", render: renderMoney("ledger") },
  { key: "stockValue", label: "قيمة البضاعة", render: renderMoney("stockValue") },
  { key: "difference", label: "الفرق", render: renderMoney("difference") },
];
// Without cost.view: no "قيمة البضاعة" column.
const NO_COST_COLUMNS = COLUMNS.filter((column) => column.key !== "stockValue");

function getRowClassName(row) {
  return row.rowType === "total" ? "bg-slate-50" : "";
}

function InventoryValueDetails({ details }) {
  const [showAll, setShowAll] = useState(false);
  const showCost = canViewCost(useSessionUser());

  const warehouses = details.warehouses ?? [];
  const withDifference = warehouses
    .filter((warehouse) => !isZeroAmount(warehouse.difference))
    .sort((a, b) => compareAbsDesc(a.difference, b.difference));
  const shown = showAll ? warehouses : withDifference;

  const rows = shown.map((warehouse) => ({ ...warehouse, rowId: warehouse.warehouseId }));
  if (rows.length === 0) rows.push({ rowId: "allMatch", rowType: "allMatch" });
  if (details.total) rows.push({ ...details.total, rowId: "total", rowType: "total" });

  const columns = showCost ? COLUMNS : NO_COST_COLUMNS;
  const table = <DataTable columns={columns} rows={rows} rowKey="rowId" rowClassName={getRowClassName} dense />;

  return (
    <div className="space-y-2">
      {showAll ? <div className="max-h-96 overflow-y-auto">{table}</div> : table}
      <Button variant="ghost" size="sm" onClick={() => setShowAll(!showAll)}>
        {showAll
          ? `عرض المخازن التي بها فرق فقط (${formatNumber(withDifference.length)})`
          : `عرض كل المخازن (${formatNumber(warehouses.length)})`}
      </Button>
    </div>
  );
}

export default InventoryValueDetails;
