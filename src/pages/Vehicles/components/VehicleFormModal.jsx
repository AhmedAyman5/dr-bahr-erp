// Add + edit a vehicle (عربية جديدة / تعديل العربية), in one modal (week7flow §11.2). Render it only while open.
// Usage:
//   {formOpen && <VehicleFormModal vehicle={null | vehicle} branches={scopedBranches} allBranches={branches}
//      onClose={close} onSaved={(saved) => …} onRefreshLists={refresh} />}
// - السواق = the employees of the CHOSEN branch (GET /employees/branch/:id, employees.view or users.manage: without
//   it the field is read only); changing the branch clears the driver (he must work in the vehicle's branch).
// - A scoped user (Week 5): the branch Select shows his branch, disabled.
// - Saving: POST = the filled fields; PATCH = only the changed ones (vehicleForm.getChangedFields). Never code /
//   warehouseId / custodyAccountId. Server errors under their field (vehicleForm.getVehicleErrorMessage); a deleted
//   driver / branch is cleared and its list loaded again.
import { useState } from "react";
import Alert from "../../../components/ui/Alert";
import Button from "../../../components/ui/Button";
import DateInput from "../../../components/ui/DateInput";
import Input from "../../../components/ui/Input";
import Modal from "../../../components/ui/Modal";
import Select from "../../../components/ui/Select";
import Textarea from "../../../components/ui/Textarea";
import useLoadData from "../../../hooks/useLoadData";
import useSessionUser from "../../../hooks/useSessionUser";
import { withMissing } from "../../../utils/documents";
import { VEHICLE_STATUSES } from "../../../utils/labels";
import { hasPermission, isBranchScoped } from "../../../utils/permissions";
import {
  BRAND_MAX,
  FORM_FIELDS,
  NAME_MAX,
  NOTES_MAX,
  PLATE_MAX,
  getChangedFields,
  getInitialForm,
  getVehicleErrorMessage,
  isFormDirty,
  toVehicleBody,
  validateForm,
} from "../vehicleForm";
import { createVehicle, getBranchEmployees, updateVehicle } from "../vehiclesApi";

const FORM_ID = "vehicle-form";

function VehicleFormModal({ vehicle, branches, allBranches, onClose, onSaved, onRefreshLists }) {
  const isEdit = Boolean(vehicle);
  const user = useSessionUser();
  const branchLocked = isBranchScoped(user);
  const canListEmployees = hasPermission(user, "employees.view") || hasPermission(user, "users.manage");

  const [initialForm] = useState(() => getInitialForm(vehicle, branches));
  const [form, setForm] = useState(initialForm);
  const [errors, setErrors] = useState({});
  const [topError, setTopError] = useState("");
  const [invalidDate, setInvalidDate] = useState(false);
  const [saving, setSaving] = useState(false);

  // The drivers of the chosen branch (none before a branch is chosen / without the permission).
  const drivers = useLoadData(
    () => (form.branchId && canListEmployees ? getBranchEmployees(form.branchId) : []),
    [form.branchId, canListEmployees],
  );

  const dirty = isFormDirty(form, initialForm) || invalidDate;
  const branchChanged = isEdit && form.branchId !== initialForm.branchId;

  function change(changes) {
    const cleared = { ...errors };
    for (const key of Object.keys(changes)) delete cleared[key];
    setForm({ ...form, ...changes });
    setErrors(cleared);
  }

  // Another branch = another driver list: the driver is cleared (sent as null on edit).
  function changeBranch(branchId) {
    change({ branchId, driverId: "" });
  }

  function changeDate(purchaseDate, { invalid }) {
    change({ purchaseDate });
    setInvalidDate(invalid);
  }

  function handleSaveError(err) {
    const message = getVehicleErrorMessage(err);
    const { code, field } = err.response?.data || {};
    if (FORM_FIELDS.includes(field)) {
      setErrors({ ...errors, [field]: message });
      setTopError("");
    } else {
      setTopError(message);
    }
    if (code === "DOES_NOT_EXIST" && field === "driverId") {
      setForm({ ...form, driverId: "" });
      drivers.refresh();
    }
    if (code === "DOES_NOT_EXIST" && field === "branchId") {
      setForm({ ...form, branchId: "", driverId: "" });
      onRefreshLists();
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setTopError("");
    const result = validateForm(form, invalidDate);
    setErrors(result.errors);
    if (!result.ok) return;

    setSaving(true);
    try {
      const saved = isEdit
        ? await updateVehicle(vehicle.id, getChangedFields(form, initialForm))
        : await createVehicle(toVehicleBody(form));
      onSaved(saved);
    } catch (err) {
      handleSaveError(err);
      setSaving(false);
    }
  }

  // The branch options: the user's (scoped) list, + the saved branch when it is not in it (deleted).
  const savedBranchName = allBranches.find((branch) => branch.id === vehicle?.branchId)?.name ?? vehicle?.branch?.name;
  const branchOptions = withMissing(
    branches.map((branch) => ({ value: branch.id, label: branch.name })),
    form.branchId,
    savedBranchName,
  );
  // While the branch's employees load, the saved driver keeps his name (not "(محذوف)" for a moment).
  const savedDriverName = form.driverId === initialForm.driverId ? vehicle?.driver?.fullName : "";
  const driverOptions = drivers.loading
    ? { options: form.driverId ? [{ value: form.driverId, label: savedDriverName || "-" }] : [], missing: false }
    : withMissing(
        (drivers.data ?? []).map((employee) => ({ value: employee.id, label: `${employee.fullName} — ${employee.code}` })),
        form.driverId,
        savedDriverName,
      );

  function renderDriver() {
    if (!canListEmployees) {
      return (
        <div>
          <Input label="السواق" value={form.driverId ? (vehicle?.driver?.fullName ?? "-") : "-"} readOnly />
          <p className="mt-1 text-xs text-slate-500">دورك مالوش صلاحية تشوف الموظفين: السواق بيتغيّر من حساب تاني</p>
        </div>
      );
    }
    let hint = "اختياري: موظف من نفس فرع العربية";
    if (!form.branchId) hint = "اختار الفرع الأول";
    else if (drivers.loading) hint = "جارٍ تحميل موظفين الفرع...";
    else if (drivers.error) hint = drivers.error;
    else if (branchChanged) hint = "الفرع اتغيّر: اختار سواق من الفرع الجديد";
    return (
      <div>
        <Select
          label="السواق"
          value={form.driverId}
          onChange={(event) => change({ driverId: event.target.value })}
          options={driverOptions.options}
          placeholder="بدون سواق"
          error={errors.driverId}
          readOnly={saving || !form.branchId || drivers.loading}
          selectClassName={driverOptions.missing ? "text-slate-400" : ""}
        />
        {!errors.driverId && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
      </div>
    );
  }

  return (
    <Modal
      open
      size="lg"
      title={isEdit ? `تعديل العربية ${vehicle.plateNumber}` : "عربية جديدة"}
      onClose={onClose}
      dirty={dirty}
      cancelLabel="إلغاء"
      closeDisabled={saving}
      footer={
        <Button type="submit" form={FORM_ID} loading={saving} disabled={isEdit && !dirty}>
          حفظ
        </Button>
      }
    >
      {topError && (
        <Alert type="error" className="mb-4">
          {topError}
        </Alert>
      )}
      {!isEdit && (
        <p className="mb-4 text-sm text-slate-500">
          البرنامج بيعمل للعربية مخزن وحساب عهدة لوحدهم أول ما تحفظ.
        </p>
      )}
      <form id={FORM_ID} onSubmit={handleSubmit} noValidate className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input
          label="رقم اللوحة"
          required
          maxLength={PLATE_MAX}
          value={form.plateNumber}
          onChange={(event) => change({ plateNumber: event.target.value })}
          error={errors.plateNumber}
          autoFocus
        />
        <Input
          label="الاسم / النوع"
          required
          maxLength={NAME_MAX}
          placeholder="مثال: ربع نقل"
          value={form.name}
          onChange={(event) => change({ name: event.target.value })}
          error={errors.name}
        />
        <Select
          label="الفرع"
          required
          value={form.branchId}
          onChange={(event) => changeBranch(event.target.value)}
          options={branchOptions.options}
          placeholder="اختر الفرع"
          error={errors.branchId}
          readOnly={saving || branchLocked}
          selectClassName={branchOptions.missing ? "text-slate-400" : ""}
        />
        {renderDriver()}
        <Select
          label="الحالة"
          value={form.status}
          onChange={(event) => change({ status: event.target.value })}
          options={VEHICLE_STATUSES}
          error={errors.status}
          readOnly={saving}
        />
        <Input
          label="العداد الحالي (كم)"
          required
          inputMode="numeric"
          dir="ltr"
          value={form.currentOdometer}
          onChange={(event) => change({ currentOdometer: event.target.value })}
          error={errors.currentOdometer}
        />
        <Input
          label="الماركة"
          maxLength={BRAND_MAX}
          value={form.brand}
          onChange={(event) => change({ brand: event.target.value })}
          error={errors.brand}
        />
        <Input
          label="الموديل"
          maxLength={BRAND_MAX}
          value={form.model}
          onChange={(event) => change({ model: event.target.value })}
          error={errors.model}
        />
        <Input
          label="سنة الصنع"
          inputMode="numeric"
          dir="ltr"
          value={form.year}
          onChange={(event) => change({ year: event.target.value })}
          error={errors.year}
        />
        <Input
          label="الحمولة (كجم)"
          inputMode="decimal"
          dir="ltr"
          value={form.capacityKg}
          onChange={(event) => change({ capacityKg: event.target.value })}
          error={errors.capacityKg}
        />
        <DateInput label="تاريخ الشراء" value={form.purchaseDate} onChange={changeDate} error={errors.purchaseDate} />
        <Input
          label="سعر الشراء"
          inputMode="decimal"
          dir="ltr"
          value={form.purchasePrice}
          onChange={(event) => change({ purchasePrice: event.target.value })}
          error={errors.purchasePrice}
        />
        <Textarea
          label="ملاحظات"
          maxLength={NOTES_MAX}
          rows={2}
          value={form.notes}
          onChange={(event) => change({ notes: event.target.value })}
          error={errors.notes}
          className="sm:col-span-2"
        />
      </form>
    </Modal>
  );
}

export default VehicleFormModal;
