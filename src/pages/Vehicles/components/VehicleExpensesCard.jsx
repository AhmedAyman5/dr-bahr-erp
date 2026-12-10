// «مصروفاتها» of a vehicle's details: its 10 newest expenses (GET /vehicle-expenses?vehicleId=), each number a link to
// the expense; «كل مصروفات العربية» → the expenses list filtered on this vehicle (?vehicle=<id>); «مصروف جديد» →
// the form with this vehicle chosen (a Button `to`: hidden without vehicle-expenses.create).
// Rendered by the page only with vehicle-expenses.view.
import { Link } from "react-router-dom";
import { Plus } from "lucide-react";
import SectionCard from "../../../components/documents/SectionCard";
import Button from "../../../components/ui/Button";
import DataTable from "../../../components/ui/DataTable";
import ErrorState from "../../../components/ui/ErrorState";
import LoadingState from "../../../components/ui/LoadingState";
import StatusBadge from "../../../components/ui/StatusBadge";
import useLoadData from "../../../hooks/useLoadData";
import { formatCount, formatDay, formatMoney } from "../../../utils/format";
import { VEHICLE_EXPENSE_TYPES, getLabel } from "../../../utils/labels";
import { getVehicleExpenses } from "../vehiclesApi";

const COLUMNS = [
  {
    key: "code",
    label: "رقم المصروف",
    render: (row) => (
      <Link to={`/vehicle-expenses/${row.id}`} dir="ltr" className="whitespace-nowrap font-medium text-primary hover:underline">
        {row.code}
      </Link>
    ),
  },
  { key: "expenseDate", label: "التاريخ", render: (row) => <span className="whitespace-nowrap">{formatDay(row.expenseDate)}</span> },
  { key: "type", label: "نوع المصروف", render: (row) => getLabel(VEHICLE_EXPENSE_TYPES, row.type) },
  {
    key: "amount",
    label: "المبلغ",
    render: (row) => (
      <span dir="ltr" className="whitespace-nowrap font-semibold">
        {formatMoney(row.amount)}
      </span>
    ),
  },
  { key: "status", label: "الحالة", render: (row) => <StatusBadge status={row.status} /> },
];

function VehicleExpensesCard({ vehicleId }) {
  const { data, loading, error, reload } = useLoadData(() => getVehicleExpenses(vehicleId), [vehicleId]);

  function renderBody() {
    if (loading) return <LoadingState message="جارٍ تحميل المصروفات..." />;
    if (error) return <ErrorState message={error} onRetry={reload} />;
    if (data.items.length === 0) return <p className="text-sm text-slate-500">مفيش مصروفات متسجلة على العربية دي.</p>;
    return (
      <>
        <DataTable columns={COLUMNS} rows={data.items} dense />
        <p className="mt-2 text-sm text-slate-500">
          {data.meta.total > data.items.length
            ? `أحدث ${data.items.length} من ${formatCount(data.meta.total, "مصروف", "مصروفات")}`
            : formatCount(data.meta.total, "مصروف", "مصروفات")}
          {" · "}
          <Link to={`/vehicle-expenses?vehicle=${vehicleId}`} className="font-medium text-primary hover:underline">
            كل مصروفات العربية
          </Link>
        </p>
      </>
    );
  }

  return (
    <SectionCard title="مصروفاتها">
      <div className="mb-3 flex justify-end">
        <Button variant="secondary" to={`/vehicle-expenses/new?vehicle=${vehicleId}`}>
          <Plus size={16} />
          مصروف جديد
        </Button>
      </div>
      {renderBody()}
    </SectionCard>
  );
}

export default VehicleExpensesCard;
