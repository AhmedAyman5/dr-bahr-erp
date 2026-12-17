// The bonuses / penalties table: الموظف · الشهر · النوع (مكافأة green / جزاء red) · المبلغ أو الأيام · السبب ·
// بواسطة (only when the users are known: users.manage) + تعديل / السجل / حذف.
import { Pencil, Trash2 } from "lucide-react";
import AuditLogButton from "../../../components/documents/AuditLogButton";
import Button from "../../../components/ui/Button";
import DataTable from "../../../components/ui/DataTable";
import StackedCell from "../../../components/ui/StackedCell";
import { formatCount, formatMoney, formatMonth } from "../../../utils/format";
import { ADJUSTMENT_TYPES, getLabel } from "../../../utils/labels";

const TYPE_CLASSES = {
  BONUS: "border-green-200 bg-green-50 text-green-700",
  PENALTY: "border-red-200 bg-red-50 text-red-700",
};

// "200" → "200.00" (money) · days "1" → "1 يوم", "3" → "3 أيام".
function valueText(row) {
  if (row.days !== null && row.days !== undefined) return formatCount(Number(row.days), "يوم", "أيام");
  return <span dir="ltr">{formatMoney(row.amount)}</span>;
}

function AdjustmentsTable({ rows, usernames, canManage, onEdit, onDelete }) {
  const columns = [
    {
      key: "employee",
      label: "الموظف",
      render: (row) => <StackedCell main={row.employee?.fullName} sub={<bdi>{row.employee?.code}</bdi>} />,
    },
    { key: "month", label: "الشهر", render: (row) => formatMonth(row.month) },
    {
      key: "type",
      label: "النوع",
      render: (row) => (
        <span className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-medium ${TYPE_CLASSES[row.type] ?? ""}`}>
          {getLabel(ADJUSTMENT_TYPES, row.type)}
        </span>
      ),
    },
    { key: "value", label: "المبلغ أو الأيام", render: valueText },
    {
      key: "reason",
      label: "السبب",
      render: (row) => <span className="block max-w-xs whitespace-normal">{row.reason}</span>,
    },
  ];
  if (usernames) {
    columns.push({ key: "createdBy", label: "بواسطة", render: (row) => usernames.get(row.createdBy) ?? "" });
  }

  function renderActions(row) {
    const label = `${getLabel(ADJUSTMENT_TYPES, row.type)} ${row.employee?.fullName ?? ""}`;
    return (
      <>
        {canManage && (
          <Button variant="ghost" size="icon" title="تعديل" aria-label={`تعديل ${label}`} onClick={() => onEdit(row)}>
            <Pencil size={16} />
          </Button>
        )}
        <AuditLogButton
          entityType="EmployeeAdjustment"
          record={row}
          entityCode={`${row.employee?.code ?? ""} ${row.month}`}
          icon
        />
        {canManage && (
          <Button variant="danger-ghost" size="icon" title="حذف" aria-label={`حذف ${label}`} onClick={() => onDelete(row)}>
            <Trash2 size={16} />
          </Button>
        )}
      </>
    );
  }

  return <DataTable columns={columns} rows={rows} renderActions={renderActions} />;
}

export default AdjustmentsTable;
