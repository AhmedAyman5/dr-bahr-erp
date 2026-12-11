// New / edit scrap note (إذن هالك): /scrap-notes/new and /scrap-notes/:id/edit. A FULL PAGE like the stock transfer
// form: this file loads the data and shows the page states; the form itself is components/ScrapNoteEditor.
// Edit: only a DRAFT (week8flow §6.2); another status → a message + "عرض التفاصيل"; an unknown / deleted id (or
// another branch's, for a scoped user) → "الإذن غير موجود أو محذوف".
// Lists (week8flow §8): the warehouses (every one, the damaged too) + branches (names) for everyone; the products only
// with products.view (else an amber note: the lines can't be filled); the suppliers only with suppliers.view (else no
// «المورد المسؤول» column).
import { useParams } from "react-router-dom";
import PageHeader from "../../components/layout/PageHeader";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import StatusBadge from "../../components/ui/StatusBadge";
import useLoadData from "../../hooks/useLoadData";
import { loadLinesUnits } from "../../hooks/useProductUnits";
import useSessionUser from "../../hooks/useSessionUser";
import { isNotFoundError } from "../../utils/errors";
import { DOCUMENT_STATUSES, getLabel } from "../../utils/labels";
import { hasPermission } from "../../utils/permissions";
import { EDITABLE_STATUSES } from "./scrapNoteHelpers";
import { getBranches, getInventories, getProductUnits, getProducts, getScrapNote, getSuppliers } from "./scrapNotesApi";
import ScrapNoteEditor from "./components/ScrapNoteEditor";

const LIST_LINK = "/scrap-notes";

// The note, or null when it does not exist (404): the page shows "not found" instead of an error.
async function loadNote(id) {
  try {
    return await getScrapNote(id);
  } catch (err) {
    if (isNotFoundError(err)) return null;
    throw err;
  }
}

// Everything the form needs. Edit: also the units of every product already on the lines.
async function loadFormData(id, canListProducts, canListSuppliers) {
  const [inventories, branches, products, suppliers, note] = await Promise.all([
    getInventories(),
    getBranches(),
    canListProducts ? getProducts() : [],
    canListSuppliers ? getSuppliers() : null,
    id ? loadNote(id) : null,
  ]);
  const units =
    note && EDITABLE_STATUSES.includes(note.status) && canListProducts
      ? await loadLinesUnits(note.lines, getProductUnits)
      : {};
  return { lists: { inventories, branches, products, suppliers }, note, units };
}

function ScrapNoteForm() {
  const user = useSessionUser();
  const canListProducts = hasPermission(user, "products.view");
  const canListSuppliers = hasPermission(user, "suppliers.view");
  const { id } = useParams();
  const isEdit = Boolean(id);
  const { data, loading, error, refreshError, reload, refresh } = useLoadData(
    () => loadFormData(id, canListProducts, canListSuppliers),
    [id ?? "", canListProducts, canListSuppliers],
  );
  const note = data?.note ?? null;
  const ready = !loading && !error && data;

  const title =
    isEdit && ready && note ? (
      <span className="inline-flex flex-wrap items-center gap-3">
        <span>
          تعديل إذن الهالك <span dir="ltr">{note.code}</span>
        </span>
        <StatusBadge status={note.status} />
      </span>
    ) : isEdit ? (
      "تعديل إذن الهالك"
    ) : (
      "إذن هالك جديد"
    );
  const back =
    isEdit && note ? { to: `${LIST_LINK}/${note.id}`, label: `الإذن ${note.code}` } : { to: LIST_LINK, label: "أذون الهالك" };

  function renderContent() {
    if (loading) return <LoadingState />;
    if (error) return <ErrorState message={error} onRetry={reload} />;
    if (isEdit && !note) {
      return (
        <EmptyState
          message="الإذن غير موجود أو محذوف"
          action={
            <Button to={LIST_LINK} variant="secondary">
              العودة إلى أذون الهالك
            </Button>
          }
        />
      );
    }
    if (isEdit && !EDITABLE_STATUSES.includes(note.status)) {
      return (
        <EmptyState
          message={`لا يمكن تعديل إذن حالته «${getLabel(DOCUMENT_STATUSES, note.status)}»`}
          action={
            <Button to={`${LIST_LINK}/${note.id}`} variant="secondary">
              عرض التفاصيل
            </Button>
          }
        />
      );
    }
    return (
      <>
        {refreshError && (
          <Alert type="error" className="mb-4">
            {refreshError}
          </Alert>
        )}
        {!canListProducts && (
          <Alert type="warning" className="mb-4">
            مش مسموحلك تشوف الأصناف، فمش هتقدر تختار أصناف الإذن. اطلب الصلاحية من مدير النظام.
          </Alert>
        )}
        <ScrapNoteEditor
          key={id ?? "new"}
          note={note}
          lists={data.lists}
          initialUnits={data.units}
          onRefreshLists={refresh}
        />
      </>
    );
  }

  return (
    <div>
      <PageHeader title={title} back={back} />
      {renderContent()}
    </div>
  );
}

export default ScrapNoteForm;
