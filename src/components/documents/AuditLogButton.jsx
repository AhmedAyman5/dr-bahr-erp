// "السجل" of a record (FRONTEND_WEEK5_READ_FIRST PART 6 §2): opens سجل العمليات filtered on this one record
// (/audit-logs?entityType=SalesInvoice&entityId=<id>&entityCode=SI-2026-000003; entityCode = the chip's text only).
// Shown only with "audit.view" (a Button `to` hides itself when /audit-logs is refused).
// Usage:
//   in a details header (after DocumentEntriesButton):  <AuditLogButton entityType="SalesInvoice" record={invoice} />
//   in a table row (an icon):  <AuditLogButton entityType="Branch" record={branch} icon />
// record = { id, code }; entityCode overrides the code (User: username, AppRole / Inventory: the name,
// ProductInventory: the product code). label = the icon's aria-label (default "السجل — <code>").
import { History } from "lucide-react";
import Button from "../ui/Button";

function auditLogPath(entityType, entityId, entityCode) {
  const params = [`entityType=${encodeURIComponent(entityType)}`, `entityId=${encodeURIComponent(entityId)}`];
  if (entityCode) params.push(`entityCode=${encodeURIComponent(entityCode)}`);
  return `/audit-logs?${params.join("&")}`;
}

function AuditLogButton({ entityType, record, entityCode = record.code, icon = false, label }) {
  const to = auditLogPath(entityType, record.id, entityCode);
  if (icon) {
    return (
      <Button variant="ghost" size="icon" to={to} title="السجل" aria-label={label ?? `السجل — ${entityCode ?? ""}`.trim()}>
        <History size={16} />
      </Button>
    );
  }
  return (
    <Button variant="secondary" to={to} title="سجل العمليات على هذا السجل">
      <History size={16} />
      السجل
    </Button>
  );
}

export default AuditLogButton;
