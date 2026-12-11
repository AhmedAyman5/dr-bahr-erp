// The table of the scrap notes list (أذون الهالك): الرقم · التاريخ · المخزن (+ «تالف») · عدد الأصناف · الحالة + the row
// actions. rows = one page of notes (usePaginatedData's items: no lines, _count.lines).
// Actions: عرض · تعديل (DRAFT only) · حذف (DRAFT only, scrap-notes.create; the page asks first).
import { Link } from "react-router-dom";
import { Trash2 } from "lucide-react";
import DocumentRowActions from "../../../components/documents/DocumentRowActions";
import Button from "../../../components/ui/Button";
import DamagedBadge from "../../../components/ui/DamagedBadge";
import DataTable from "../../../components/ui/DataTable";
import StackedCell from "../../../components/ui/StackedCell";
import StatusBadge from "../../../components/ui/StatusBadge";
import useSessionUser from "../../../hooks/useSessionUser";
import { formatCount, formatDay } from "../../../utils/format";
import { DOCUMENT_STATUSES, getLabel } from "../../../utils/labels";
import { hasPermission } from "../../../utils/permissions";

const BASE_PATH = "/scrap-notes";

const COLUMNS = [
  {
    key: "code",
    label: "الرقم",
    render: (row) => (
      <Link to={`${BASE_PATH}/${row.id}`} dir="ltr" className="whitespace-nowrap font-medium text-primary hover:underline">
        {row.code}
      </Link>
    ),
  },
  {
    key: "scrapDate",
    label: "التاريخ",
    render: (row) => <span className="whitespace-nowrap">{formatDay(row.scrapDate)}</span>,
  },
  {
    key: "warehouse",
    label: "المخزن",
    render: (row) => (
      <StackedCell
        main={
          <span className="inline-flex flex-wrap items-center gap-2">
            {row.warehouse?.name ?? "-"}
            {row.warehouse?.isDamaged && <DamagedBadge title="مخزن التالف بتاع الفرع" />}
          </span>
        }
        sub={row.branch?.name}
      />
    ),
  },
  {
    key: "lines",
    label: "عدد الأصناف",
    render: (row) => formatCount(row._count?.lines ?? 0, "صنف", "أصناف"),
  },
  { key: "status", label: "الحالة", render: (row) => <StatusBadge status={row.status} /> },
];

// onDelete(row) → the page asks (ConfirmDialog) and deletes.
function ScrapNotesTable({ rows, onDelete }) {
  const canCreate = hasPermission(useSessionUser(), "scrap-notes.create");

  function renderActions(row) {
    const isDraft = row.status === "DRAFT";
    const statusLabel = getLabel(DOCUMENT_STATUSES, row.status);
    return (
      <>
        <DocumentRowActions
          basePath={BASE_PATH}
          row={row}
          canEdit={isDraft}
          blockedTitle={`لا يمكن تعديل إذن حالته «${statusLabel}»`}
        />
        {canCreate &&
          (isDraft ? (
            <Button variant="danger-ghost" size="icon" title="حذف" aria-label={`حذف ${row.code}`} onClick={() => onDelete(row)}>
              <Trash2 size={16} />
            </Button>
          ) : (
            // A disabled button shows no tooltip in every browser: the title sits on a wrapper.
            <span title={`لا يمكن حذف إذن حالته «${statusLabel}»`}>
              <Button variant="danger-ghost" size="icon" disabled aria-label={`حذف ${row.code}`}>
                <Trash2 size={16} />
              </Button>
            </span>
          ))}
      </>
    );
  }

  return <DataTable columns={COLUMNS} rows={rows} renderActions={renderActions} />;
}

export default ScrapNotesTable;
