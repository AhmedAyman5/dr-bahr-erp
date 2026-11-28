// The row actions of a document list: عرض (opens the details) + تعديل (opens the form). In a status that can't be
// edited تعديل is disabled, with the reason as a tooltip.
// Usage:
//   renderActions={(row) => (
//     <DocumentRowActions
//       basePath="/purchase-invoices"
//       row={row}                                            // { id, code, status }
//       canEdit={EDITABLE_STATUSES.includes(row.status)}
//       blockedTitle={`لا يمكن تعديل فاتورة حالتها «${getLabel(DOCUMENT_STATUSES, row.status)}»`}
//     />
//   )}
import { Eye, Pencil } from "lucide-react";
import Button from "../ui/Button";

function DocumentRowActions({ basePath, row, canEdit, blockedTitle }) {
  return (
    <>
      <Button variant="ghost" className="px-2" to={`${basePath}/${row.id}`} title="عرض" aria-label={`عرض ${row.code}`}>
        <Eye size={16} />
      </Button>
      {canEdit ? (
        <Button
          variant="ghost"
          className="px-2"
          to={`${basePath}/${row.id}/edit`}
          title="تعديل"
          aria-label={`تعديل ${row.code}`}
        >
          <Pencil size={16} />
        </Button>
      ) : (
        // A disabled button shows no tooltip in every browser: the title sits on a wrapper.
        <span title={blockedTitle}>
          <Button variant="ghost" className="px-2" disabled aria-label={`تعديل ${row.code}`}>
            <Pencil size={16} />
          </Button>
        </span>
      )}
    </>
  );
}

export default DocumentRowActions;
