// "النسخ المحفوظة": GET /system/backups in the server's order (newest first). Read only: no download / delete /
// restore (decision 17), so no actions column. "في النسخة التانية": ✓ / ✗ per file, "-" when there is no second folder.
import DataTable from "../../../components/ui/DataTable";
import EmptyState from "../../../components/ui/EmptyState";
import { formatDateTime, formatFileSize } from "../../../utils/format";

function copyColumn(hasCopyDir) {
  return {
    key: "inCopyDir",
    label: "في النسخة التانية",
    render: (row) => {
      if (!hasCopyDir) return "-";
      return row.inCopyDir ? (
        <span className="font-medium text-green-700">✓ موجودة</span>
      ) : (
        <span className="text-slate-500">✗ مش موجودة</span>
      );
    },
  };
}

function BackupsTable({ backups, hasCopyDir }) {
  if (backups.length === 0) return <EmptyState message="مفيش نسخ احتياطية لسه" />;

  const columns = [
    { key: "fileName", label: "الملف", render: (row) => <span dir="ltr">{row.fileName}</span> },
    { key: "createdAt", label: "الوقت", render: (row) => formatDateTime(row.createdAt) },
    { key: "size", label: "الحجم", render: (row) => <span dir="ltr">{formatFileSize(row.size)}</span> },
    copyColumn(hasCopyDir),
  ];
  return <DataTable columns={columns} rows={backups} rowKey="fileName" />;
}

export default BackupsTable;
