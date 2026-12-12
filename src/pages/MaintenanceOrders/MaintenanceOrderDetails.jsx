// One maintenance order (أمر صيانة): /maintenance-orders/:id — the info, the spare parts (in warranty) or the charge
// invoice (out of warranty), and the actions of maintenanceActions.js (week8flow §6.2). بدء الصيانة / جاهز / تسليم /
// إلغاء الأمر open a dialog first (components/OrderActionDialog runs it).
// «تسليم» is the ONLY moment with stock and money: the parts leave their warehouses at the average cost and the
// entry 5104 مصروفات الضمان debit / 1104 المخزون credit is written (no parts = no entry). Cancelling a delivered order
// brings the parts back at the same cost and reverses the entry.
// After an action the order the server returned is shown right away (no reload). 409 INVALID_STATUS / 404 or a
// delivery refused for stock → the Arabic message + a silent refresh, so the buttons follow the real state.
import { useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { BookOpenText } from "lucide-react";
import PageHeader from "../../components/layout/PageHeader";
import AuditLogButton from "../../components/documents/AuditLogButton";
import DocumentActions from "../../components/documents/DocumentActions";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import StatusBadge from "../../components/ui/StatusBadge";
import UnsavedChangesDialog from "../../components/ui/UnsavedChangesDialog";
import useLoadData from "../../hooks/useLoadData";
import { loadLinesUnits } from "../../hooks/useProductUnits";
import useRouteMessage from "../../hooks/useRouteMessage";
import useSessionUser from "../../hooks/useSessionUser";
import useUnsavedChanges from "../../hooks/useUnsavedChanges";
import { getLineError, isNotFoundError } from "../../utils/errors";
import { MAINTENANCE_STATUSES } from "../../utils/labels";
import { hasPermission } from "../../utils/permissions";
import { getMaintenanceActions } from "./maintenanceActions";
import { getMaintenanceErrorMessage } from "./maintenanceErrors";
import { OPEN_STATUSES, arePartsDirty, partsFromServer } from "./maintenanceHelpers";
import {
  changeStatus,
  deleteMaintenanceOrder,
  getInventories,
  getMaintenanceOrder,
  getProductUnits,
  getProducts,
} from "./maintenanceOrdersApi";
import ChargeInvoiceCard from "./components/ChargeInvoiceCard";
import MaintenanceInfo from "./components/MaintenanceInfo";
import OrderActionDialog from "./components/OrderActionDialog";
import PartsEditor from "./components/PartsEditor";
import PartsTable from "./components/PartsTable";

const LIST_LINK = "/maintenance-orders";

// The order (null = not found) + what the parts editor needs: an open order in warranty, with maintenance.create and
// products.view → the products, the warehouses and the units of the saved parts.
async function loadDetails(id, canEditParts) {
  let order;
  try {
    order = await getMaintenanceOrder(id);
  } catch (err) {
    if (isNotFoundError(err)) return { order: null };
    throw err;
  }
  if (!canEditParts || !order.underWarranty || !OPEN_STATUSES.includes(order.status)) return { order, parts: null };
  const [products, inventories, units] = await Promise.all([
    getProducts(),
    getInventories(),
    loadLinesUnits(order.parts, getProductUnits),
  ]);
  return { order, parts: { lists: { products, inventories }, units } };
}

function MaintenanceOrderDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const user = useSessionUser();
  const canEditParts = hasPermission(user, "maintenance.create") && hasPermission(user, "products.view");
  const { data, loading, error, refreshError, reload, refresh, setData } = useLoadData(
    () => loadDetails(id, canEditParts),
    [id, canEditParts],
  );
  const [successMessage, showSuccessMessage, hideSuccessMessage] = useRouteMessage();
  const [actionError, setActionError] = useState("");
  const [errorLineIndex, setErrorLineIndex] = useState(null);
  const [dialog, setDialog] = useState(null); // "start" | "ready" | "deliver" | "cancel"
  const [partsDraft, setPartsDraft] = useState(null); // the typed part rows (null = the saved ones)

  const order = data?.order ?? null;
  const ready = !loading && !error && order;
  const savedParts = useMemo(() => partsFromServer(order?.parts ?? []), [order]);
  const partsLines = partsDraft ?? savedParts;
  const partsDirty = partsDraft !== null && arePartsDirty(partsDraft, savedParts);
  const guard = useUnsavedChanges(partsDirty);

  function showUpdated(updated, message) {
    // A new answer: the parts editor stays only while the order is open in warranty (its lists are kept).
    setData({ ...data, order: updated });
    setPartsDraft(null);
    setActionError("");
    setErrorLineIndex(null);
    showSuccessMessage(message);
  }

  function showActionError(err, action) {
    hideSuccessMessage();
    setActionError(getMaintenanceErrorMessage(err, { action }));
    const lineError = getLineError(err);
    setErrorLineIndex(lineError ? lineError.lineIndex : null);
    // Someone changed / deleted it meanwhile, or the stock changed: show the real state.
    refresh();
  }

  async function handleBackToRepair() {
    try {
      showUpdated(await changeStatus(order.id, { status: "IN_REPAIR" }), `الأمر ${order.code} رجع «تحت الصيانة»`);
    } catch (err) {
      showActionError(err, "status");
    }
  }

  async function handleDelete() {
    try {
      await deleteMaintenanceOrder(order.id);
      guard.allowNavigation();
      navigate(LIST_LINK, { state: { successMessage: `تم حذف الأمر ${order.code}` } });
    } catch (err) {
      showActionError(err, "delete");
    }
  }

  function renderParts() {
    if (!order.underWarranty) {
      return <ChargeInvoiceCard order={order} onLinked={showUpdated} />;
    }
    const editable = OPEN_STATUSES.includes(order.status) && data.parts;
    if (!editable) return <PartsTable order={order} errorLineIndex={errorLineIndex} />;
    return (
      <PartsEditor
        order={order}
        lines={partsLines}
        onChange={setPartsDraft}
        dirty={partsDirty}
        lists={data.parts.lists}
        initialUnits={data.parts.units}
        errorLineIndex={errorLineIndex}
        onSaved={(updated) => showUpdated(updated, `تم حفظ قطع الغيار للأمر ${updated.code}`)}
      />
    );
  }

  function renderContent() {
    if (loading) return <LoadingState />;
    if (error) return <ErrorState message={error} onRetry={reload} />;
    if (!order) {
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
    return (
      <>
        <MaintenanceInfo order={order} />
        {renderParts()}
      </>
    );
  }

  const title = ready ? (
    <span className="inline-flex flex-wrap items-center gap-3">
      <span>
        أمر الصيانة <span dir="ltr">{order.code}</span>
      </span>
      <StatusBadge status={order.status} labels={MAINTENANCE_STATUSES} />
    </span>
  ) : (
    "أمر الصيانة"
  );
  const actions = ready
    ? getMaintenanceActions(
        order,
        {
          onStart: () => setDialog("start"),
          onReady: () => setDialog("ready"),
          onDeliver: () => setDialog("deliver"),
          onCancel: () => setDialog("cancel"),
          onBackToRepair: handleBackToRepair,
          onDelete: handleDelete,
        },
        partsDirty ? { disabled: true, title: "احفظ قطع الغيار الأول" } : {},
      )
    : [];
  // «عرض القيد» once delivered with parts; after a cancel the entry + its reversal («عرض القيود»).
  const entriesLink =
    ready && order.journalEntry
      ? `/journal-entries?${new URLSearchParams({ sourceType: "MO", sourceCode: order.code })}`
      : null;

  return (
    <div>
      <PageHeader
        title={title}
        back={{ to: LIST_LINK, label: "أوامر الصيانة" }}
        action={
          ready && (
            <>
              <DocumentActions key={order.status} actions={actions} />
              {entriesLink && (
                <Button variant="secondary" to={entriesLink} title="القيود المحاسبية للأمر ده">
                  <BookOpenText size={16} />
                  {order.status === "CANCELLED" ? "عرض القيود" : "عرض القيد"}
                </Button>
              )}
              <AuditLogButton entityType="MaintenanceOrder" record={order} />
            </>
          )
        }
      />
      {successMessage && (
        <Alert type="success" className="mb-4" onClose={hideSuccessMessage}>
          {successMessage}
        </Alert>
      )}
      {actionError && (
        <Alert type="error" className="mb-4" onClose={() => setActionError("")}>
          {actionError}
        </Alert>
      )}
      {refreshError && (
        <Alert type="error" className="mb-4">
          {refreshError}
        </Alert>
      )}
      {renderContent()}
      {ready && dialog && (
        <OrderActionDialog
          key={dialog}
          dialog={dialog}
          order={order}
          onClose={() => setDialog(null)}
          onDone={(updated, message) => {
            setDialog(null);
            showUpdated(updated, message);
          }}
          onPageError={(err, action) => {
            setDialog(null);
            showActionError(err, action);
          }}
        />
      )}
      <UnsavedChangesDialog guard={guard} />
    </div>
  );
}

export default MaintenanceOrderDetails;
