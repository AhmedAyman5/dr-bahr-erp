// The roles table (pages/Roles): الدور (name / description) · الصلاحيات · عدد المستخدمين + تعديل · السجل · حذف.
// The system administrator's role: "كل الصلاحيات" and both actions disabled (the server refuses them).
// حذف is disabled while active users have the role (move them to another role first).
import { Pencil, Trash2 } from "lucide-react";
import AuditLogButton from "../../../components/documents/AuditLogButton";
import Button from "../../../components/ui/Button";
import DataTable from "../../../components/ui/DataTable";
import StackedCell from "../../../components/ui/StackedCell";
import { formatCount, formatNumber } from "../../../utils/format";
import { SUPER_ADMIN_ROLE_TEXT } from "../roleForm";

const COLUMNS = [
  {
    key: "name",
    label: "الدور",
    render: (row) => (
      <StackedCell
        main={<span className="font-medium">{row.name}</span>}
        sub={row.description && <span className="block max-w-md whitespace-normal">{row.description}</span>}
      />
    ),
  },
  {
    key: "permissions",
    label: "الصلاحيات",
    render: (row) =>
      row.isSuperAdmin ? (
        <span className="rounded-full border border-primary/25 bg-primary-soft px-2.5 py-0.5 text-xs font-medium text-primary">
          كل الصلاحيات
        </span>
      ) : (
        formatCount(row.permissions.length, "صلاحية", "صلاحيات")
      ),
  },
  { key: "usersCount", label: "عدد المستخدمين", render: (row) => formatNumber(row.usersCount) },
];

function deleteBlockedTitle(role) {
  if (role.isSuperAdmin) return SUPER_ADMIN_ROLE_TEXT;
  if (role.usersCount > 0) return `الدور ده عليه ${formatCount(role.usersCount, "مستخدم", "مستخدمين")}: انقلهم لدور تاني الأول`;
  return "";
}

function RolesTable({ rows, onEdit, onDelete }) {
  function renderActions(role) {
    const deleteBlocked = deleteBlockedTitle(role);
    return (
      <>
        <Button
          variant="ghost"
          size="icon"
          title={role.isSuperAdmin ? SUPER_ADMIN_ROLE_TEXT : "تعديل"}
          aria-label={`تعديل ${role.name}`}
          disabled={role.isSuperAdmin}
          onClick={() => onEdit(role)}
        >
          <Pencil size={16} />
        </Button>
        {/* AppRole lines: entityCode = the role name. */}
        <AuditLogButton
          entityType="AppRole"
          record={role}
          entityCode={role.name}
          icon
          label={`السجل — ${role.name}`}
        />
        <Button
          variant="danger-ghost"
          size="icon"
          title={deleteBlocked || "حذف"}
          aria-label={`حذف ${role.name}`}
          disabled={Boolean(deleteBlocked)}
          onClick={() => onDelete(role)}
        >
          <Trash2 size={16} />
        </Button>
      </>
    );
  }

  return <DataTable columns={COLUMNS} rows={rows} renderActions={renderActions} />;
}

export default RolesTable;
