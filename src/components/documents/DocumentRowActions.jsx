// The row actions of a document list: عرض (opens the details) + تعديل (opens the form). In a status that can't be
// edited تعديل is disabled, with the reason as a tooltip; without the module's ".create" it is not shown.
// Usage:
//   renderActions={(row) => (
//     <DocumentRowActions
//       basePath="/purchase-invoices"
//       row={row}                                            // { id, code, status }
//       canEdit={EDITABLE_STATUSES.includes(row.status)}
//       blockedTitle={`لا يمكن تعديل فاتورة حالتها «${getLabel(DOCUMENT_STATUSES, row.status)}»`}
//     />
//   )}
//   hideEdit → no تعديل at all (Week 5: a transfer of another branch is read only for a scoped user)
import { Eye, Pencil } from "lucide-react";
import useSessionUser from "../../hooks/useSessionUser";
import { canOpenPage } from "../../routes/pagePermissions";
import Button from "../ui/Button";

// Week 5: a user who may not open the edit page (no "<module>.create") sees no تعديل at all, in any status.
function DocumentRowActions({ basePath, row, canEdit, blockedTitle, hideEdit = false }) {
  const user = useSessionUser();
  const mayEdit = canOpenPage(user, `${basePath}/${row.id}/edit`);
  return (
    <>
      <Button variant="ghost" size="icon" to={`${basePath}/${row.id}`} title="عرض" aria-label={`عرض ${row.code}`}>
        <Eye size={16} />
      </Button>
      {!mayEdit || hideEdit ? null : canEdit ? (
        <Button
          variant="ghost"
          size="icon"
          to={`${basePath}/${row.id}/edit`}
          title="تعديل"
          aria-label={`تعديل ${row.code}`}
        >
          <Pencil size={16} />
        </Button>
      ) : (
        // A disabled button shows no tooltip in every browser: the title sits on a wrapper.
        <span title={blockedTitle}>
          <Button variant="ghost" size="icon" disabled aria-label={`تعديل ${row.code}`}>
            <Pencil size={16} />
          </Button>
        </span>
      )}
    </>
  );
}

export default DocumentRowActions;
