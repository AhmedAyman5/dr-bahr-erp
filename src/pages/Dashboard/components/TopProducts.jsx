// "أكتر الأصناف مبيعًا في الشهر": the server's top 5 (largest net sales first) in a dense table; the quantity is in the
// primary unit (pieces, sold − returned). Empty → a gray line. "تقرير المبيعات" = a Button link (hidden when refused).
import { Package } from "lucide-react";
import Button from "../../../components/ui/Button";
import DataTable from "../../../components/ui/DataTable";
import { formatMoney, formatQuantity } from "../../../utils/format";
import DashboardCard from "./DashboardCard";

// The card is narrow (2/5 of the row at lg): a long name wraps instead of pushing the amounts out.
const COLUMNS = [
  { key: "name", label: "الصنف", render: (row) => <span className="block whitespace-normal">{row.name}</span> },
  { key: "quantity", label: "الكمية", render: (row) => <span dir="ltr">{formatQuantity(row.quantity)}</span> },
  {
    key: "netSales",
    label: "صافي المبيعات",
    render: (row) => (
      <span dir="ltr" className="whitespace-nowrap">
        {formatMoney(row.netSales)}
      </span>
    ),
  },
];

function TopProducts({ products }) {
  return (
    <DashboardCard
      title="أكتر الأصناف مبيعًا في الشهر"
      note="الكمية بالوحدة الأساسية"
      icon={Package}
      color="stock"
      className="lg:col-span-2"
      action={
        <Button to="/reports/sales" variant="ghost" size="sm">
          تقرير المبيعات
        </Button>
      }
    >
      {products.length === 0 ? (
        <p className="py-8 text-center text-sm text-slate-600">مفيش مبيعات الشهر ده</p>
      ) : (
        <DataTable columns={COLUMNS} rows={products} rowKey="productId" dense />
      )}
    </DashboardCard>
  );
}

export default TopProducts;
