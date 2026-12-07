// The audit lines table (pages/AuditLogs), 5 columns + the details button so it fits 1280:
// الوقت (+ "بواسطة <username>") · العملية (soft badge) · السجل (kind + code) · الفرع · IP.
// A failed login with an unknown username (userId null): السجل = "اسم مستخدم غير موجود: <what was typed>".
import { Eye } from "lucide-react";
import Button from "../../../components/ui/Button";
import DataTable from "../../../components/ui/DataTable";
import StackedCell from "../../../components/ui/StackedCell";
import { formatDateTime } from "../../../utils/format";
import { auditActionColor, auditActionLabel, entityTypeLabel, isUnknownLogin } from "../auditLabels";

export function ActionBadge({ action }) {
  return (
    <span className={`whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium ${auditActionColor(action)}`}>
      {auditActionLabel(action)}
    </span>
  );
}

// A failed login with a username that does not exist: "اسم مستخدم غير موجود: <what was typed>".
export function UnknownLoginText({ line }) {
  return (
    <span className="block max-w-56 whitespace-normal">
      اسم مستخدم غير موجود: <bdi dir="ltr">{line.username}</bdi>
    </span>
  );
}

// The record's code: a document number / username (ltr) or a role / warehouse NAME (Arabic): <bdi> finds the
// direction by itself, so neither is scrambled.
export function EntityCode({ code }) {
  return code ? <bdi className="block max-w-48 truncate">{code}</bdi> : "-";
}

// The record of a line: "<kind>" + its code under it; an unknown username of a failed login instead.
function AuditRecord({ line }) {
  if (isUnknownLogin(line)) return <UnknownLoginText line={line} />;
  return (
    <StackedCell
      main={entityTypeLabel(line.entityType)}
      sub={line.entityCode && <EntityCode code={line.entityCode} />}
    />
  );
}

// "بواسطة <username>" (nobody for a failed login of an unknown username: the record column says it).
function byUser(line) {
  if (!line.userId) return null;
  return (
    <>
      بواسطة <bdi dir="ltr">{line.username}</bdi>
    </>
  );
}

function AuditLogsTable({ rows, findBranchName, onShowDetails }) {
  const columns = [
    {
      key: "createdAt",
      label: "الوقت",
      render: (row) => (
        <StackedCell main={<span className="whitespace-nowrap">{formatDateTime(row.createdAt)}</span>} sub={byUser(row)} />
      ),
    },
    { key: "action", label: "العملية", render: (row) => <ActionBadge action={row.action} /> },
    { key: "entity", label: "السجل", render: (row) => <AuditRecord line={row} /> },
    {
      key: "branchId",
      label: "الفرع",
      render: (row) => {
        if (!row.branchId) return "-";
        return findBranchName(row.branchId) ?? <span className="text-slate-400">فرع محذوف</span>;
      },
    },
    {
      key: "ip",
      label: "IP",
      render: (row) => (
        <bdi dir="ltr" className="text-xs text-slate-500">
          {row.ip ?? "-"}
        </bdi>
      ),
    },
  ];

  return (
    <DataTable
      columns={columns}
      rows={rows}
      renderActions={(row) => (
        <Button
          variant="ghost"
          size="icon"
          title="التفاصيل"
          aria-label={`تفاصيل العملية: ${auditActionLabel(row.action)} ${row.entityCode ?? ""}`.trim()}
          onClick={() => onShowDetails(row)}
        >
          <Eye size={16} />
        </Button>
      )}
    />
  );
}

export default AuditLogsTable;
