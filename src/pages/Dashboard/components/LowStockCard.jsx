// "حد الطلب" (only when the answer has "lowStock": stock.view): the CURRENT stock (not on the chosen day).
// count > 0 → amber "<count> صنف وصل لحد الطلب" + the server's first 10 (largest shortage first): الصنف · المخزن ·
// الناقص (amber), and "+ N كمان" when there are more. count 0 → a green line. "حد الطلب" = a Button link to the
// reorder tab of the stock reports (hidden when refused). The card is amber (TriangleAlert) while something is short,
// green (PackageCheck) when nothing is (prompt 103).
import { PackageCheck, TriangleAlert } from "lucide-react";
import Button from "../../../components/ui/Button";
import DataTable from "../../../components/ui/DataTable";
import { formatCount, formatNumber, formatQuantity } from "../../../utils/format";
import DashboardCard from "./DashboardCard";

const COLUMNS = [
  { key: "productName", label: "الصنف" },
  { key: "warehouseName", label: "المخزن" },
  {
    key: "shortage",
    label: "الناقص",
    render: (row) => (
      <span dir="ltr" className="font-semibold text-amber-700">
        {formatQuantity(row.shortage)}
      </span>
    ),
  },
];

function LowStockCard({ lowStock }) {
  const { count, items } = lowStock;
  const more = count - items.length;
  // The items have no id (a product can be short in two warehouses): the row's place is its key.
  const rows = items.map((item, index) => ({ ...item, rowId: index }));

  return (
    <DashboardCard
      title="حد الطلب"
      note="الرصيد الحالي بالوحدة الأساسية"
      icon={count === 0 ? PackageCheck : TriangleAlert}
      color={count === 0 ? "success" : "warning"}
      action={
        <Button to="/reports/stock?tab=reorder" variant="ghost" size="sm">
          حد الطلب
        </Button>
      }
    >
      {count === 0 ? (
        <p className="py-6 text-center text-sm font-medium text-green-700">مفيش أصناف وصلت لحد الطلب ✓</p>
      ) : (
        <>
          <p className="mb-2 text-sm font-semibold text-amber-700">{formatCount(count, "صنف وصل لحد الطلب", "أصناف وصلت لحد الطلب")}</p>
          <DataTable columns={COLUMNS} rows={rows} rowKey="rowId" dense />
          {more > 0 && <p className="mt-2 text-xs text-slate-600">+ {formatNumber(more)} كمان</p>}
        </>
      )}
    </DashboardCard>
  );
}

export default LowStockCard;
