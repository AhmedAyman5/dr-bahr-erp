// The vehicle expense form (new + edit) as a full page: the cards of VehicleExpenseFields + the sticky save bar.
// Rendered by VehicleExpenseForm once its data is loaded. A save always makes / keeps a DRAFT (ترحيل is on the
// details page).
// - Choosing the vehicle fills السواق with its driver (the employees of ITS branch: GET /employees/branch/:id, only
//   with employees.view or users.manage; without it the driver is not sent = the vehicle's driver).
// - The type decides the fields (expenseForm.typeFields); «طريقة الدفع» decides cashAccountId OR supplierId.
// - Unsaved changes: useUnsavedChanges; a successful save → the details page with a success message.
// - Server errors (CLAUDE.md order): INVALID_STATUS → the top alert + "عرض التفاصيل" · a field → under it
//   (expenseForm.getExpenseErrorMessage) · DOES_NOT_EXIST clears that choice + reloads the lists.
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import FormSaveBar from "../../../components/documents/FormSaveBar";
import SaveErrorAlert from "../../../components/documents/SaveErrorAlert";
import UnsavedChangesDialog from "../../../components/ui/UnsavedChangesDialog";
import useLoadData from "../../../hooks/useLoadData";
import useSessionUser from "../../../hooks/useSessionUser";
import useUnsavedChanges from "../../../hooks/useUnsavedChanges";
import { hasPermission } from "../../../utils/permissions";
import {
  CLEAR_ON_MISSING,
  FORM_FIELDS,
  getExpenseErrorMessage,
  getInitialForm,
  isFormDirty,
  validateForm,
} from "../expenseForm";
import { createVehicleExpense, getBranchEmployees, updateVehicleExpense } from "../vehicleExpensesApi";
import VehicleExpenseFields from "./VehicleExpenseFields";

const FORM_ID = "vehicle-expense-form";
const CHECK_FIELDS = "راجع الحقول المحددة باللون الأحمر";

function VehicleExpenseEditor({ expense, lists, prefill, onRefreshLists }) {
  const navigate = useNavigate();
  const user = useSessionUser();
  const isEdit = Boolean(expense);
  const canListEmployees = hasPermission(user, "employees.view") || hasPermission(user, "users.manage");

  const [initialForm] = useState(() => getInitialForm(expense, lists.vehicles, prefill));
  const [form, setForm] = useState(initialForm);
  const [invalid, setInvalid] = useState({ expenseDate: false, nextServiceDate: false });
  const [errors, setErrors] = useState({});
  const [topError, setTopError] = useState("");
  const [statusBlocked, setStatusBlocked] = useState(false);
  const [saving, setSaving] = useState(false);

  const vehicle = lists.vehicles.find((item) => item.id === form.vehicleId) ?? null;
  // The vehicle's branch (a deleted vehicle of a saved draft: the expense's own branch).
  const branchId = vehicle?.branchId ?? (form.vehicleId === expense?.vehicleId ? expense.branchId : "");
  const drivers = useLoadData(
    () => (branchId && canListEmployees ? getBranchEmployees(branchId) : []),
    [branchId, canListEmployees],
  );

  const dirty = isFormDirty(form, initialForm) || invalid.expenseDate || invalid.nextServiceDate;
  const guard = useUnsavedChanges(dirty);
  const detailsLink = isEdit ? `/vehicle-expenses/${expense.id}` : null;

  function change(changes) {
    const cleared = { ...errors };
    for (const key of Object.keys(changes)) delete cleared[key];
    setForm({ ...form, ...changes });
    setErrors(cleared);
  }

  // Another vehicle → its driver (the driver works in the vehicle's branch).
  function changeVehicle(vehicleId) {
    const next = lists.vehicles.find((item) => item.id === vehicleId);
    change({ vehicleId, driverId: next?.driverId ?? "" });
  }

  function changeDate(field) {
    return (value, flags) => {
      change({ [field]: value });
      setInvalid({ ...invalid, [field]: flags.invalid });
    };
  }

  function handleSaveError(err) {
    const message = getExpenseErrorMessage(err);
    const { code, field } = err.response?.data || {};
    setTopError(message);
    if (code === "INVALID_STATUS") {
      setStatusBlocked(true);
      return;
    }
    if (FORM_FIELDS.includes(field)) setErrors({ ...errors, [field]: message });
    if (code === "DOES_NOT_EXIST" && CLEAR_ON_MISSING[field]) {
      setForm({ ...form, ...CLEAR_ON_MISSING[field] });
      onRefreshLists();
      if (field === "driverId") drivers.refresh();
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setTopError("");
    setStatusBlocked(false);
    const result = validateForm(form, invalid);
    setErrors(result.errors);
    if (!result.ok) {
      setTopError(CHECK_FIELDS);
      return;
    }

    setSaving(true);
    const options = { sendDriver: canListEmployees };
    try {
      const saved = isEdit
        ? await updateVehicleExpense(expense.id, form, options)
        : await createVehicleExpense(form, options);
      const successMessage = isEdit
        ? `تم حفظ تعديلات المصروف ${saved.code}`
        : `تم حفظ المصروف ${saved.code} كمسودة — راجعه ثم رحّله`;
      guard.allowNavigation();
      navigate(`/vehicle-expenses/${saved.id}`, { state: { successMessage } });
    } catch (err) {
      handleSaveError(err);
      setSaving(false);
    }
  }

  return (
    <form id={FORM_ID} onSubmit={handleSubmit} noValidate>
      <SaveErrorAlert message={topError} detailsLink={statusBlocked ? detailsLink : null} />

      <VehicleExpenseFields
        form={form}
        errors={errors}
        lists={lists}
        expense={expense}
        vehicle={vehicle}
        drivers={canListEmployees ? drivers : null}
        disabled={saving}
        onChange={change}
        onVehicleChange={changeVehicle}
        onDateChange={changeDate}
      />

      <FormSaveBar saving={saving} onCancel={() => navigate(detailsLink ?? "/vehicle-expenses")} />

      <UnsavedChangesDialog guard={guard} />
    </form>
  );
}

export default VehicleExpenseEditor;
