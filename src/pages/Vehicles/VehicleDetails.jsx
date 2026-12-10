// One vehicle: /vehicles/:id (vehicles.view; week7flow §11.2). GET /vehicles/:id → «بيانات العربية» + 3 cards:
// «رصيد العهدة» (custodyBalance + «حركة العهدة»), «البضاعة على العربية» (cost only with cost.view), «المستندات»
// (add / renew / delete with vehicles.manage) + «يومياتها» (with vehicle-days.view) + «مصروفاتها» (with
// vehicle-expenses.view).
// Header (vehicles.manage): تعديل (VehicleFormModal) · حذف (asks first; only a vehicle that never did anything: the
// 400 "has activity" → an amber alert + «خلّيها متوقفة» = PATCH status INACTIVE) · السجل.
// 404 (missing / deleted / another branch's) = "العربية غير موجودة أو محذوفة".
import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { CirclePause, Pencil, Trash2 } from "lucide-react";
import PageHeader from "../../components/layout/PageHeader";
import AuditLogButton from "../../components/documents/AuditLogButton";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import useLoadData from "../../hooks/useLoadData";
import useRouteMessage from "../../hooks/useRouteMessage";
import useSessionUser from "../../hooks/useSessionUser";
import { scopeFormLists } from "../../utils/branchScope";
import { getErrorMessage, isNotFoundError } from "../../utils/errors";
import { canViewCost, hasPermission } from "../../utils/permissions";
import { VEHICLE_IN_USE, isVehicleInUse } from "./vehicleForm";
import { deleteVehicle, getBranches, getVehicle, stopVehicle } from "./vehiclesApi";
import VehicleCustodyCard from "./components/VehicleCustodyCard";
import VehicleDocumentsCard from "./components/VehicleDocumentsCard";
import VehicleDaysCard from "./components/VehicleDaysCard";
import VehicleExpensesCard from "./components/VehicleExpensesCard";
import VehicleFormModal from "./components/VehicleFormModal";
import VehicleInfo from "./components/VehicleInfo";
import VehicleStatusBadge from "./components/VehicleStatusBadge";
import VehicleStockCard from "./components/VehicleStockCard";

// The vehicle (null = not found) + the branches for the edit form (only for vehicles.manage).
async function loadDetails(id, canManage) {
  const [vehicle, branches] = await Promise.all([
    getVehicle(id).catch((err) => {
      if (isNotFoundError(err)) return null;
      throw err;
    }),
    canManage ? getBranches() : [],
  ]);
  return { vehicle, branches };
}

function VehicleDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const user = useSessionUser();
  const canManage = hasPermission(user, "vehicles.manage");
  const showCost = canViewCost(user);
  const canSeeExpenses = hasPermission(user, "vehicle-expenses.view");
  const canSeeDays = hasPermission(user, "vehicle-days.view");
  const { data, loading, error, refreshError, reload, refresh } = useLoadData(() => loadDetails(id, canManage), [id, canManage]);
  const [successMessage, showSuccessMessage, hideSuccessMessage] = useRouteMessage();
  const [actionError, setActionError] = useState("");
  const [inUse, setInUse] = useState(false); // the delete was refused: the vehicle has activity
  const [formOpen, setFormOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  const vehicle = data?.vehicle ?? null;
  const ready = !loading && !error && vehicle;

  function showSuccess(message) {
    setActionError("");
    setInUse(false);
    showSuccessMessage(message);
    refresh();
  }

  function showError(message) {
    hideSuccessMessage();
    setActionError(message);
  }

  async function handleDelete() {
    setBusy(true);
    try {
      await deleteVehicle(vehicle.id);
      navigate("/vehicles", { state: { successMessage: `تم حذف العربية ${vehicle.plateNumber}` } });
    } catch (err) {
      hideSuccessMessage();
      if (isVehicleInUse(err)) {
        setActionError("");
        setInUse(true);
      } else {
        setActionError(getErrorMessage(err));
        refresh();
      }
      setBusy(false);
      setConfirmDelete(false);
    }
  }

  async function handleStop() {
    setBusy(true);
    try {
      await stopVehicle(vehicle.id);
      showSuccess(`العربية ${vehicle.plateNumber} بقت «متوقفة»`);
    } catch (err) {
      showError(getErrorMessage(err));
    }
    setBusy(false);
  }

  function handleSaved(saved) {
    setFormOpen(false);
    showSuccess(`تم حفظ تعديلات العربية ${saved.plateNumber}`);
  }

  function renderInUse() {
    if (!inUse) return null;
    return (
      <Alert type="warning" className="mb-4" onClose={() => setInUse(false)}>
        <div className="flex flex-wrap items-center gap-3">
          <span>{VEHICLE_IN_USE}</span>
          {vehicle.status !== "INACTIVE" && (
            <Button variant="secondary" size="sm" onClick={handleStop} loading={busy}>
              <CirclePause size={16} />
              خلّيها متوقفة
            </Button>
          )}
        </div>
      </Alert>
    );
  }

  function renderContent() {
    if (loading) return <LoadingState />;
    if (error) return <ErrorState message={error} onRetry={reload} />;
    if (!vehicle) {
      return (
        <EmptyState
          message="العربية غير موجودة أو محذوفة"
          action={
            <Button to="/vehicles" variant="secondary">
              العودة إلى العربيات
            </Button>
          }
        />
      );
    }
    return (
      <>
        {renderInUse()}
        <VehicleInfo vehicle={vehicle} />
        <div className="grid grid-cols-1 gap-x-4 lg:grid-cols-3">
          <VehicleCustodyCard vehicle={vehicle} />
          <div className="lg:col-span-2">
            <VehicleStockCard vehicle={vehicle} showCost={showCost} />
          </div>
        </div>
        <VehicleDocumentsCard vehicle={vehicle} canManage={canManage} onChanged={showSuccess} onError={showError} />
        {canSeeDays && <VehicleDaysCard vehicleId={vehicle.id} />}
        {canSeeExpenses && <VehicleExpensesCard vehicleId={vehicle.id} />}
      </>
    );
  }

  const title = ready ? (
    <span className="inline-flex flex-wrap items-center gap-3">
      <span>العربية {vehicle.plateNumber}</span>
      <VehicleStatusBadge status={vehicle.status} />
    </span>
  ) : (
    "العربية"
  );

  return (
    <div>
      <PageHeader
        title={title}
        back={{ to: "/vehicles", label: "العربيات" }}
        action={
          ready && (
            <>
              {canManage && (
                <>
                  <Button variant="secondary" onClick={() => setFormOpen(true)}>
                    <Pencil size={16} />
                    تعديل
                  </Button>
                  <Button variant="danger-ghost" onClick={() => setConfirmDelete(true)}>
                    <Trash2 size={16} />
                    حذف
                  </Button>
                </>
              )}
              <AuditLogButton entityType="Vehicle" record={vehicle} />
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

      {formOpen && vehicle && (
        <VehicleFormModal
          vehicle={vehicle}
          branches={scopeFormLists(user, { branches: data.branches }).branches}
          allBranches={data.branches}
          onClose={() => setFormOpen(false)}
          onSaved={handleSaved}
          onRefreshLists={refresh}
        />
      )}
      <ConfirmDialog
        open={confirmDelete}
        title="حذف العربية"
        message={`هل أنت متأكد من حذف العربية ${vehicle?.plateNumber ?? ""}؟ مخزنها وحساب عهدتها ومستنداتها هيتمسحوا معاها. العربية اللي عليها أي حركة مش هتتمسح: خلّيها «متوقفة».`}
        confirmLabel="حذف العربية"
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(false)}
        loading={busy}
      />
    </div>
  );
}

export default VehicleDetails;
