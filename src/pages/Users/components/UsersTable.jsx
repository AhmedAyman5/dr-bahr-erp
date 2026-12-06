// The users table (pages/Users): username + email (+ "(أنت)"), role badge, employee, branch, last login, and the row
// actions تعديل · حذف (disabled on the logged-in user's own account). Names come from the page's lists:
// findEmployeeName / findBranchName return undefined for a deleted record → "موظف محذوف" / "فرع محذوف".
import { Pencil, Trash2 } from "lucide-react";
import Button from "../../../components/ui/Button";
import DataTable from "../../../components/ui/DataTable";
import StackedCell from "../../../components/ui/StackedCell";
import { formatDateTime } from "../../../utils/format";
import { getLabel, ROLES } from "../../../utils/labels";

function UsersTable({ rows, currentUserId, findEmployeeName, findBranchName, onEdit, onDelete }) {
  const columns = [
    // The email is stacked under the username (StackedCell) so the table fits without scrolling.
    {
      key: "username",
      label: "اسم المستخدم",
      render: (row) => (
        <StackedCell
          main={
            <span className="flex items-center gap-2">
              <span dir="ltr">{row.username}</span>
              {row.id === currentUserId && (
                <span className="rounded-full bg-primary-soft px-2 py-0.5 text-xs font-medium text-primary">
                  (أنت)
                </span>
              )}
            </span>
          }
          sub={row.email && <span dir="ltr">{row.email}</span>}
        />
      ),
    },
    {
      key: "role",
      label: "الصلاحية",
      render: (row) => (
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
            row.role === "SUPERADMIN" ? "bg-primary-soft text-primary" : "bg-slate-100 text-slate-700"
          }`}
        >
          {getLabel(ROLES, row.role)}
        </span>
      ),
    },
    {
      key: "employeeId",
      label: "الموظف",
      render: (row) => {
        if (!row.employeeId) return "-";
        return findEmployeeName(row.employeeId) ?? <span className="text-slate-400">موظف محذوف</span>;
      },
    },
    {
      key: "branchId",
      label: "الفرع",
      render: (row) => {
        if (!row.branchId) return "-";
        return findBranchName(row.branchId) ?? <span className="text-slate-400">فرع محذوف</span>;
      },
    },
    {
      key: "lastLoginDate",
      label: "آخر دخول",
      render: (row) =>
        row.lastLoginDate ? (
          formatDateTime(row.lastLoginDate)
        ) : (
          <span className="text-slate-400">لم يسجل الدخول بعد</span>
        ),
    },
  ];

  function renderActions(user) {
    const isSelf = user.id === currentUserId;
    return (
      <>
        <Button
          variant="ghost"
          size="icon"
          title="تعديل"
          aria-label={`تعديل ${user.username}`}
          onClick={() => onEdit(user)}
        >
          <Pencil size={16} />
        </Button>
        <Button
          variant="danger-ghost"
          size="icon"
          title={isSelf ? "لا يمكنك حذف حسابك" : "حذف"}
          aria-label={`حذف ${user.username}`}
          disabled={isSelf}
          onClick={() => onDelete(user)}
        >
          <Trash2 size={16} />
        </Button>
      </>
    );
  }

  return <DataTable columns={columns} rows={rows} renderActions={renderActions} />;
}

export default UsersTable;
