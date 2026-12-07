// The users table (pages/Users): username + email (+ "(أنت)"), role badge, employee, branch, last login, and the row
// actions تعديل · السجل · حذف. حذف is disabled on the logged-in user's own account; a non system administrator
// (canManageSuperAdmins false) gets both disabled on a system administrator's row. Names come from the page's lists:
// findEmployeeName / findBranchName return undefined for a deleted record → "موظف محذوف" / "فرع محذوف".
import { Pencil, Trash2 } from "lucide-react";
import AuditLogButton from "../../../components/documents/AuditLogButton";
import Button from "../../../components/ui/Button";
import DataTable from "../../../components/ui/DataTable";
import StackedCell from "../../../components/ui/StackedCell";
import { formatDateTime } from "../../../utils/format";
import { SUPER_ADMIN_ONLY_TEXT } from "../userRules";

function UsersTable({ rows, currentUserId, canManageSuperAdmins, findEmployeeName, findBranchName, onEdit, onDelete }) {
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
      label: "الدور",
      render: (row) => (
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
            row.role?.isSuperAdmin ? "bg-primary-soft text-primary" : "bg-slate-100 text-slate-700"
          }`}
        >
          {row.role?.name ?? "-"}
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
    // Only a system administrator edits / deletes a system administrator (403 field id).
    const locked = user.role?.isSuperAdmin === true && !canManageSuperAdmins;
    let deleteTitle = "حذف";
    if (isSelf) deleteTitle = "لا يمكنك حذف المستخدم الخاص بك";
    else if (locked) deleteTitle = SUPER_ADMIN_ONLY_TEXT;
    return (
      <>
        <Button
          variant="ghost"
          size="icon"
          title={locked ? SUPER_ADMIN_ONLY_TEXT : "تعديل"}
          aria-label={`تعديل ${user.username}`}
          disabled={locked}
          onClick={() => onEdit(user)}
        >
          <Pencil size={16} />
        </Button>
        <AuditLogButton
          entityType="User"
          record={user}
          entityCode={user.username}
          icon
          label={`السجل — ${user.username}`}
        />
        <Button
          variant="danger-ghost"
          size="icon"
          title={deleteTitle}
          aria-label={`حذف ${user.username}`}
          disabled={isSelf || locked}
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
