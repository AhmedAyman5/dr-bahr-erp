// The details of ONE audit line (read only): its fields + what changed (auditChanges.js).
// Usage: {line && <AuditDetailsModal line={line} branchName={...} permissionLabels={labelsOrNull} onClose={...} />}
// permissionLabels = { key: label } when the user may read GET /permissions (roles.manage), else null (keys shown).
import DataTable from "../../../components/ui/DataTable";
import Modal from "../../../components/ui/Modal";
import { InfoGrid, InfoItem } from "../../../components/documents/InfoGrid";
import { formatDateTime } from "../../../utils/format";
import { formatAuditChanges } from "../auditChanges";
import { entityTypeLabel, formatIp, isUnknownLogin } from "../auditLabels";
import { ActionBadge, EntityCode, UnknownLoginText } from "./AuditLogsTable";

const CHANGE_COLUMNS = [
  {
    key: "label",
    label: "الحقل",
    render: (row) => (row.labelLtr ? <bdi dir="ltr">{row.label}</bdi> : row.label),
  },
  { key: "from", label: "قبل", render: (row) => <span className="block max-w-56 whitespace-normal">{row.from}</span> },
  { key: "to", label: "بعد", render: (row) => <span className="block max-w-56 whitespace-normal">{row.to}</span> },
];

// "اتضاف" / "اتشال": a list of permissions (Arabic labels, or the keys ltr).
function PermissionList({ title, items, className }) {
  return (
    <div>
      <p className={`mb-1 text-sm font-semibold ${className}`}>{title}</p>
      {items.length === 0 ? (
        <p className="text-sm text-slate-500">لا يوجد</p>
      ) : (
        <ul className="list-inside list-disc space-y-0.5 text-sm text-slate-700">
          {items.map((item) => (
            <li key={item.key}>{item.ltr ? <bdi dir="ltr">{item.text}</bdi> : item.text}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ChangesSection({ changes, permissionLabels }) {
  const formatted = formatAuditChanges(changes, { permissionLabels });
  if (formatted.empty) return <p className="text-sm text-slate-500">لا توجد تفاصيل إضافية</p>;

  return (
    <div className="space-y-4">
      {formatted.notes.length > 0 && (
        <ul className="list-inside list-disc space-y-1 text-sm text-slate-700">
          {formatted.notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      )}
      {formatted.rows.length > 0 && <DataTable columns={CHANGE_COLUMNS} rows={formatted.rows} rowKey="key" dense />}
      {formatted.permissions && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <PermissionList title="اتضاف" items={formatted.permissions.added} className="text-green-700" />
          <PermissionList title="اتشال" items={formatted.permissions.removed} className="text-red-700" />
        </div>
      )}
    </div>
  );
}

function AuditDetailsModal({ line, branchName, permissionLabels, onClose }) {
  return (
    <Modal open size="lg" title="تفاصيل العملية" onClose={onClose} cancelLabel="إغلاق">
      <InfoGrid>
        <InfoItem label="الوقت">{formatDateTime(line.createdAt)}</InfoItem>
        <InfoItem label="المستخدم">
          <bdi dir="ltr">{line.username || "-"}</bdi>
        </InfoItem>
        <InfoItem label="العملية">
          <ActionBadge action={line.action} />
        </InfoItem>
        <InfoItem label="نوع السجل">{entityTypeLabel(line.entityType)}</InfoItem>
        <InfoItem label="الكود">
          {isUnknownLogin(line) ? <UnknownLoginText line={line} /> : <EntityCode code={line.entityCode} />}
        </InfoItem>
        <InfoItem label="الفرع">{branchName}</InfoItem>
        <InfoItem label="عنوان الجهاز (IP)">
          <bdi dir="ltr">{formatIp(line.ip)}</bdi>
        </InfoItem>
      </InfoGrid>

      <h3 className="mt-5 mb-2 text-sm font-semibold text-slate-900">التغييرات</h3>
      <ChangesSection changes={line.changes} permissionLabels={permissionLabels} />
    </Modal>
  );
}

export default AuditDetailsModal;
