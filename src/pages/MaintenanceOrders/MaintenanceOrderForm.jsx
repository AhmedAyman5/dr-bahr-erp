// استلام جهاز / تعديل أمر صيانة: /maintenance-orders/new and /maintenance-orders/:id/edit. A FULL PAGE like the other
// document forms: this file loads the data and shows the page states; the form itself is components/MaintenanceEditor.
// Edit: only an open order (RECEIVED / IN_REPAIR / READY, week8flow §6.2); another status → a message + "عرض
// التفاصيل"; an unknown / deleted id (or another branch's, for a scoped user) → "الأمر غير موجود أو محذوف".
// Lists (week8flow §8): branches for everyone (scoped: his branch only, preselected and locked); customers only with
// customers.view, products only with products.view (else an amber note: the form can't be filled). The technicians,
// the customer's invoices and the chosen invoice load inside the editor (they follow the form).
import { useParams } from "react-router-dom";
import PageHeader from "../../components/layout/PageHeader";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import StatusBadge from "../../components/ui/StatusBadge";
import useLoadData from "../../hooks/useLoadData";
import useSessionUser from "../../hooks/useSessionUser";
import { scopeFormLists } from "../../utils/branchScope";
import { isNotFoundError } from "../../utils/errors";
import { MAINTENANCE_STATUSES, getLabel } from "../../utils/labels";
import { hasPermission } from "../../utils/permissions";
import { OPEN_STATUSES } from "./maintenanceHelpers";
import { getBranches, getCustomers, getMaintenanceOrder, getProducts } from "./maintenanceOrdersApi";
import MaintenanceEditor from "./components/MaintenanceEditor";

const LIST_LINK = "/maintenance-orders";

// The order, or null when it does not exist (404): the page shows "not found" instead of an error.
async function loadOrder(id) {
  try {
    return await getMaintenanceOrder(id);
  } catch (err) {
    if (isNotFoundError(err)) return null;
    throw err;
  }
}

async function loadFormData(id, canListCustomers, canListProducts) {
  const [branches, customers, products, order] = await Promise.all([
    getBranches(),
    canListCustomers ? getCustomers() : [],
    canListProducts ? getProducts() : [],
    id ? loadOrder(id) : null,
  ]);
  return { lists: { branches, customers, products }, order };
}

function MaintenanceOrderForm() {
  const user = useSessionUser();
  const canListCustomers = hasPermission(user, "customers.view");
  const canListProducts = hasPermission(user, "products.view");
  const { id } = useParams();
  const isEdit = Boolean(id);
  const { data, loading, error, refreshError, reload, refresh } = useLoadData(
    () => loadFormData(id, canListCustomers, canListProducts),
    [id ?? "", canListCustomers, canListProducts],
  );
  const order = data?.order ?? null;
  const ready = !loading && !error && data;

  const title =
    isEdit && ready && order ? (
      <span className="inline-flex flex-wrap items-center gap-3">
        <span>
          تعديل أمر الصيانة <span dir="ltr">{order.code}</span>
        </span>
        <StatusBadge status={order.status} labels={MAINTENANCE_STATUSES} />
      </span>
    ) : isEdit ? (
      "تعديل أمر الصيانة"
    ) : (
      "استلام جهاز"
    );
  const back =
    isEdit && order
      ? { to: `${LIST_LINK}/${order.id}`, label: `الأمر ${order.code}` }
      : { to: LIST_LINK, label: "أوامر الصيانة" };

  function renderContent() {
    if (loading) return <LoadingState />;
    if (error) return <ErrorState message={error} onRetry={reload} />;
    if (isEdit && !order) {
      return (
        <EmptyState
          message="الأمر غير موجود أو محذوف"
          action={
            <Button to={LIST_LINK} variant="secondary">
              العودة إلى أوامر الصيانة
            </Button>
          }
        />
      );
    }
    if (isEdit && !OPEN_STATUSES.includes(order.status)) {
      return (
        <EmptyState
          message={`لا يمكن تعديل أمر حالته «${getLabel(MAINTENANCE_STATUSES, order.status)}»`}
          action={
            <Button to={`${LIST_LINK}/${order.id}`} variant="secondary">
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
        {(!canListCustomers || !canListProducts) && (
          <Alert type="warning" className="mb-4">
            مش مسموحلك تشوف العملاء أو الأصناف، فمش هتقدر تختار العميل أو الجهاز. اطلب الصلاحية من مدير النظام.
          </Alert>
        )}
        <MaintenanceEditor key={id ?? "new"} order={order} lists={scopeFormLists(user, data.lists)} onRefreshLists={refresh} />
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

export default MaintenanceOrderForm;
