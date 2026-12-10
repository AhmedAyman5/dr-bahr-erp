// One vehicle day: /vehicle-days/:id (vehicle-days.view; week7flow §11.4, vehicle-days.txt). ONE page for the whole
// day: GET /:id = the day + deliveries + the LIVE summary (the server collects it from the POSTED documents of that
// date: nothing is typed here but the deliveries and the close). «تحديث» = GET /:id again.
//   DRAFT (مفتوحة):  the shortcut links (DayShortcuts) + العهدة · المبيعات · البضاعة · التوصيلات (editable) · بيانات
//                    اليومية (+ العداد); buttons تعديل (DayFormModal) · قفل اليومية (CloseDayModal) · حذف
//   POSTED (مقفولة): + «التسوية» on top; إلغاء اليومية · عرض القيد
//   CANCELLED:       read only; «عرض القيود» when the day had an entry
// EVERY write answers the whole day again: it replaces the screen (setData, no flash). 409 INVALID_STATUS / 404 →
// the Arabic message + a silent refresh (the buttons follow the real state). The vehicle (GET /vehicles/:id, only with
// vehicles.view, an open day only) gives the shortcuts its custody account; a failure only drops that prefill.
import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { RefreshCw } from "lucide-react";
import PageHeader from "../../components/layout/PageHeader";
import AuditLogButton from "../../components/documents/AuditLogButton";
import DocumentActions from "../../components/documents/DocumentActions";
import DocumentEntriesButton from "../../components/documents/DocumentEntriesButton";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import StatusBadge from "../../components/ui/StatusBadge";
import useLoadData from "../../hooks/useLoadData";
import useRouteMessage from "../../hooks/useRouteMessage";
import useSessionUser from "../../hooks/useSessionUser";
import { isNotFoundError } from "../../utils/errors";
import { VEHICLE_DAY_STATUSES } from "../../utils/labels";
import { hasPermission } from "../../utils/permissions";
import { getDayActions } from "./dayActions";
import { DAY_NOT_FOUND, getDayErrorMessage } from "./dayForm";
import {
  cancelVehicleDay,
  deleteVehicleDay,
  getVehicle,
  getVehicleDay,
  saveDeliveries,
} from "./vehicleDaysApi";
import CloseDayModal from "./components/CloseDayModal";
import CustodyCard from "./components/CustodyCard";
import DayFormModal from "./components/DayFormModal";
import DayInfo from "./components/DayInfo";
import DayShortcuts from "./components/DayShortcuts";
import DeliveriesCard from "./components/DeliveriesCard";
import GoodsCard from "./components/GoodsCard";
import SalesCard from "./components/SalesCard";

// { day (null = not found), vehicle (null = not loaded) }.
async function loadPage(id, canViewVehicle) {
  let day;
  try {
    day = await getVehicleDay(id);
  } catch (err) {
    if (isNotFoundError(err)) return { day: null, vehicle: null };
    throw err;
  }
  const vehicle = day.status === "DRAFT" && canViewVehicle ? await getVehicle(day.vehicleId).catch(() => null) : null;
  return { day, vehicle };
}

function VehicleDayDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const user = useSessionUser();
  const canViewVehicle = hasPermission(user, "vehicles.view");
  const { data, loading, error, refreshError, reload, refresh, setData } = useLoadData(
    () => loadPage(id, canViewVehicle),
    [id, canViewVehicle],
  );
  const [successMessage, showSuccessMessage, hideSuccessMessage] = useRouteMessage();
  const [actionError, setActionError] = useState("");
  const [modal, setModal] = useState(null); // "edit" | "close" | null
  const [refreshing, setRefreshing] = useState(false);
  const [savingDeliveries, setSavingDeliveries] = useState(false);

  const day = data?.day ?? null;
  const ready = !loading && !error && day;
  const isDraft = day?.status === "DRAFT";

  function showDay(updated) {
    setData({ ...data, day: updated });
  }

  function showUpdated(updated, message) {
    showDay(updated);
    setActionError("");
    showSuccessMessage(message);
  }

  function showActionError(err, deliveries) {
    hideSuccessMessage();
    setActionError(getDayErrorMessage(err, deliveries));
    refresh();
  }

  // «تحديث»: GET /:id again (the summary follows the documents posted meanwhile).
  async function handleRefresh() {
    setRefreshing(true);
    try {
      showDay(await getVehicleDay(day.id));
      setActionError("");
    } catch (err) {
      hideSuccessMessage();
      setActionError(isNotFoundError(err) ? DAY_NOT_FOUND : getDayErrorMessage(err));
    }
    setRefreshing(false);
  }

  async function handleCancel() {
    try {
      showUpdated(await cancelVehicleDay(day.id), `تم إلغاء اليومية ${day.code} وعكس قيد التسوية`);
    } catch (err) {
      showActionError(err);
    }
  }

  async function handleDelete() {
    try {
      await deleteVehicleDay(day.id);
      navigate("/vehicle-days", { state: { successMessage: `تم حذف اليومية ${day.code}` } });
    } catch (err) {
      showActionError(err);
    }
  }

  // The deliveries card's whole list → PUT. → true when saved (the picker closes).
  async function handleSaveDeliveries(list) {
    setSavingDeliveries(true);
    try {
      showUpdated(await saveDeliveries(day.id, list), "تم حفظ التوصيلات");
      setSavingDeliveries(false);
      return true;
    } catch (err) {
      showActionError(err, list);
      setSavingDeliveries(false);
      return false;
    }
  }

  function handleEdited(updated) {
    setModal(null);
    showUpdated(updated, `تم تعديل اليومية ${updated.code}`);
  }

  function handleClosed(updated) {
    setModal(null);
    showUpdated(updated, `تم قفل اليومية ${updated.code} وعمل قيد التسوية`);
  }

  function renderContent() {
    if (loading) return <LoadingState />;
    if (error) return <ErrorState message={error} onRetry={reload} />;
    if (!day) {
      return (
        <EmptyState
          message={DAY_NOT_FOUND}
          action={
            <Button to="/vehicle-days" variant="secondary">
              العودة إلى يوميات العربيات
            </Button>
          }
        />
      );
    }
    return (
      <>
        {isDraft && <DayShortcuts day={day} vehicle={data.vehicle} />}
        <div className="grid grid-cols-1 gap-x-4 xl:grid-cols-2">
          <CustodyCard summary={day.summary} />
          <SalesCard summary={day.summary} />
        </div>
        <div className="grid grid-cols-1 gap-x-4 xl:grid-cols-2">
          <GoodsCard summary={day.summary} />
          <DeliveriesCard
            day={day}
            editable={isDraft && hasPermission(user, "vehicle-days.create")}
            canPickInvoices={hasPermission(user, "sales-invoices.view")}
            saving={savingDeliveries}
            onSave={handleSaveDeliveries}
          />
        </div>
        <DayInfo day={day} />
      </>
    );
  }

  const title = ready ? (
    <span className="inline-flex flex-wrap items-center gap-3">
      <span>
        يومية عربية <span dir="ltr">{day.code}</span>
      </span>
      <StatusBadge status={day.status} labels={VEHICLE_DAY_STATUSES} />
    </span>
  ) : (
    "يومية عربية"
  );
  const actions = ready
    ? getDayActions(day, {
        onEdit: () => setModal("edit"),
        onClose: () => setModal("close"),
        onCancel: handleCancel,
        onDelete: handleDelete,
      })
    : [];

  return (
    <div>
      <PageHeader
        title={title}
        subtitle={ready ? `${day.vehicle?.plateNumber ?? ""} · ${day.driver?.fullName ?? ""}` : undefined}
        back={{ to: "/vehicle-days", label: "يوميات العربيات" }}
        action={
          ready && (
            <>
              <DocumentActions key={day.status} actions={actions} />
              <Button variant="secondary" onClick={handleRefresh} loading={refreshing} title="هات آخر الأرقام">
                <RefreshCw size={16} />
                تحديث
              </Button>
              {day.journalEntry && <DocumentEntriesButton sourceType="VD" document={day} />}
              <AuditLogButton entityType="VehicleDay" record={day} />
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

      {modal === "edit" && day && <DayFormModal day={day} onClose={() => setModal(null)} onSaved={handleEdited} />}
      {modal === "close" && day && (
        <CloseDayModal day={day} onClose={() => setModal(null)} onSaved={showDay} onClosed={handleClosed} />
      )}
    </div>
  );
}

export default VehicleDayDetails;
