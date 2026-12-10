// New / edit sales return (مرتجع بيع): /sales-returns/new (also /new?invoice=<id>, from the invoice's "عمل مرتجع")
// and /sales-returns/:id/edit. A FULL PAGE (not a modal), like the purchase return form. This file loads the data and
// shows the page states; the form itself is components/ReturnEditor (it starts from the loaded data).
//
// Edit: only a DRAFT return (week3flow §6.3); another status → a message + "عرض التفاصيل".
// An unknown / deleted id → "مرتجع البيع غير موجود أو محذوف".
import { useParams, useSearchParams } from "react-router-dom";
import PageHeader from "../../components/layout/PageHeader";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import StatusBadge from "../../components/ui/StatusBadge";
import useLoadData from "../../hooks/useLoadData";
import useSessionUser from "../../hooks/useSessionUser";
import { isNotFoundError } from "../../utils/errors";
import { DOCUMENT_STATUSES, getLabel } from "../../utils/labels";
import { hasPermission } from "../../utils/permissions";
import { getCurrencies, getCustomers, getProducts, getSalesReturn, getVehicles } from "./salesReturnsApi";
import { EDITABLE_STATUSES } from "./returnForm";
import ReturnEditor from "./components/ReturnEditor";

const LIST_LINK = "/sales-returns";

// The return, or null when it does not exist (404): the page shows "not found" instead of an error.
async function loadReturn(id) {
  try {
    return await getSalesReturn(id);
  } catch (err) {
    if (isNotFoundError(err)) return null;
    throw err;
  }
}

// The warehouses of the vehicles (Week 7): only with vehicles.view; a failure → none (it is only a hint).
async function loadVanWarehouseIds(canListVehicles) {
  if (!canListVehicles) return [];
  try {
    return (await getVehicles()).map((vehicle) => vehicle.warehouseId);
  } catch {
    return [];
  }
}

// Everything the form needs: the picker's customers, the currencies (the invoice currency caption), the products
// (primary unit names), the vans' warehouses (the refund hint) and the return on edit.
async function loadFormData(id, canListVehicles) {
  const [customers, products, currencies, vanWarehouseIds, ret] = await Promise.all([
    getCustomers(),
    getProducts(),
    getCurrencies(),
    loadVanWarehouseIds(canListVehicles),
    id ? loadReturn(id) : null,
  ]);
  return { lists: { customers, products, currencies, vanWarehouseIds }, ret };
}

function SalesReturnForm() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const isEdit = Boolean(id);
  // ?invoice=<id> (new only): the invoice is chosen and locked.
  const linkInvoiceId = isEdit ? "" : searchParams.get("invoice") || "";
  const canListVehicles = hasPermission(useSessionUser(), "vehicles.view");
  const { data, loading, error, refreshError, reload } = useLoadData(
    () => loadFormData(id, canListVehicles),
    [id ?? "", canListVehicles],
  );
  const ret = data?.ret ?? null;
  const ready = !loading && !error && data;

  const title =
    isEdit && ready && ret ? (
      <span className="inline-flex flex-wrap items-center gap-3">
        <span>
          تعديل مرتجع البيع <span dir="ltr">{ret.code}</span>
        </span>
        <StatusBadge status={ret.status} />
      </span>
    ) : isEdit ? (
      "تعديل مرتجع البيع"
    ) : (
      "مرتجع بيع جديد"
    );
  const back =
    isEdit && ret
      ? { to: `/sales-returns/${ret.id}`, label: `مرتجع البيع ${ret.code}` }
      : { to: LIST_LINK, label: "مرتجعات البيع" };

  function renderContent() {
    if (loading) return <LoadingState />;
    if (error) return <ErrorState message={error} onRetry={reload} />;
    if (isEdit && !ret) {
      return (
        <EmptyState
          message="مرتجع البيع غير موجود أو محذوف"
          action={
            <Button to={LIST_LINK} variant="secondary">
              العودة إلى مرتجعات البيع
            </Button>
          }
        />
      );
    }
    if (isEdit && !EDITABLE_STATUSES.includes(ret.status)) {
      return (
        <EmptyState
          message={`لا يمكن تعديل هذا المرتجع لأن حالته «${getLabel(DOCUMENT_STATUSES, ret.status)}»`}
          action={
            <Button to={`/sales-returns/${ret.id}`} variant="secondary">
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
        <ReturnEditor key={id ?? `new-${linkInvoiceId}`} ret={ret} lists={data.lists} linkInvoiceId={linkInvoiceId} />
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

export default SalesReturnForm;
