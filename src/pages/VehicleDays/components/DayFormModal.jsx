// «فتح يومية» (open, from the list) and «تعديل» (a DRAFT day, from its page) in ONE modal (week7flow §11.4 OPEN).
// Open: العربية* (GET /vehicles?status=ACTIVE) · تاريخ اليومية* (today) · السواق (pre-filled with the van's; the
// employees of ITS branch, employees.view or users.manage — without them the van's driver is used, nothing sent) ·
// عداد أول اليوم (pre-filled with the van's currentOdometer) · ملاحظات. A van has one day per date and one open day at a
// time: the server's refusals show under العربية / التاريخ (dayForm.getDayErrorMessage).
// Edit: the vehicle and the date are read only (they never change: delete the day and open another one); PATCH = the
// changed fields only.
// Usage: <DayFormModal day={day | null} onClose={…} onSaved={(savedDay) => …} />
import { useState } from "react";
import Alert from "../../../components/ui/Alert";
import Button from "../../../components/ui/Button";
import DateInput from "../../../components/ui/DateInput";
import Input from "../../../components/ui/Input";
import Modal from "../../../components/ui/Modal";
import SearchSelect from "../../../components/ui/SearchSelect";
import Select from "../../../components/ui/Select";
import Textarea from "../../../components/ui/Textarea";
import useLoadData from "../../../hooks/useLoadData";
import useSessionUser from "../../../hooks/useSessionUser";
import { withMissing } from "../../../utils/documents";
import { formatDay } from "../../../utils/format";
import { hasPermission } from "../../../utils/permissions";
import {
  getDayErrorMessage,
  getEditChanges,
  getEditForm,
  getOpenForm,
  prefillFromVehicle,
  validateEditForm,
  validateOpenForm,
  vehicleOptions,
} from "../dayForm";
import { getActiveVehicles, getBranchEmployees, openVehicleDay, updateVehicleDay } from "../vehicleDaysApi";

const FORM_ID = "vehicle-day-form";
const FIELDS = ["vehicleId", "dayDate", "driverId", "odometerStart", "notes"];

function DayFormModal({ day, onClose, onSaved }) {
  const isEdit = Boolean(day);
  const user = useSessionUser();
  const canPickDriver = hasPermission(user, "employees.view") || hasPermission(user, "users.manage");

  const [initialForm] = useState(() => (isEdit ? getEditForm(day) : getOpenForm()));
  const [form, setForm] = useState(initialForm);
  const [errors, setErrors] = useState({});
  const [topError, setTopError] = useState("");
  const [invalidDate, setInvalidDate] = useState(false);
  const [saving, setSaving] = useState(false);

  // The ACTIVE vehicles (open only).
  const vehicles = useLoadData(() => (isEdit ? [] : getActiveVehicles()), [isEdit]);
  const vehicle = isEdit ? null : (vehicles.data ?? []).find((item) => item.id === form.vehicleId);
  const branchId = isEdit ? day.branchId : (vehicle?.branchId ?? "");
  const drivers = useLoadData(
    () => (branchId && canPickDriver ? getBranchEmployees(branchId) : []),
    [branchId, canPickDriver],
  );

  const dirty = FIELDS.some((key) => key in initialForm && form[key] !== initialForm[key]) || invalidDate;

  function change(changes) {
    const cleared = { ...errors };
    for (const key of Object.keys(changes)) delete cleared[key];
    setForm({ ...form, ...changes });
    setErrors(cleared);
  }

  function changeVehicle(vehicleId) {
    const chosen = (vehicles.data ?? []).find((item) => item.id === vehicleId);
    setForm(prefillFromVehicle(form, chosen));
    setErrors({});
  }

  function handleError(err) {
    const message = getDayErrorMessage(err);
    const { code, field } = err.response?.data || {};
    if (FIELDS.includes(field)) {
      setErrors({ ...errors, [field]: message });
      setTopError("");
    } else {
      setTopError(message);
    }
    if (code === "DOES_NOT_EXIST" && field === "vehicleId") {
      setForm({ ...form, vehicleId: "", driverId: "" });
      vehicles.refresh();
    }
    if (code === "DOES_NOT_EXIST" && field === "driverId") {
      setForm({ ...form, driverId: "" });
      drivers.refresh();
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setTopError("");
    const result = isEdit
      ? validateEditForm(form)
      : validateOpenForm(form, { invalidDate, needsDriver: canPickDriver && vehicle && !vehicle.driverId });
    setErrors(result.errors);
    if (!result.ok) return;
    setSaving(true);
    try {
      const saved = isEdit
        ? await updateVehicleDay(day.id, getEditChanges(form, initialForm, canPickDriver))
        : await openVehicleDay(form, { sendDriver: canPickDriver });
      onSaved(saved);
    } catch (err) {
      handleError(err);
      setSaving(false);
    }
  }

  // The driver: a Select of the branch's employees, or read only (no permission → the van's / the day's driver).
  function renderDriver() {
    const currentName = isEdit ? day.driver?.fullName : vehicle?.driver?.fullName;
    if (!canPickDriver) {
      return (
        <div>
          <Input label="السواق" value={currentName ?? "سواق العربية"} readOnly />
          <p className="mt-1 text-xs text-slate-500">دورك مالوش صلاحية تشوف الموظفين: هيتسجل سواق العربية</p>
        </div>
      );
    }
    // The name of the pre-filled driver (the day's / the van's), shown while the employees load.
    const knownName = isEdit ? day.driver?.fullName : vehicle?.driver?.fullName;
    const { options } = drivers.loading
      ? { options: form.driverId ? [{ value: form.driverId, label: knownName || "-" }] : [] }
      : withMissing(
          (drivers.data ?? []).map((employee) => ({ value: employee.id, label: `${employee.fullName} — ${employee.code}` })),
          form.driverId,
          knownName,
        );
    return (
      <Select
        label="السواق"
        required
        value={form.driverId}
        onChange={(event) => change({ driverId: event.target.value })}
        options={options}
        placeholder={branchId ? "اختر السواق" : "اختر العربية الأول"}
        error={errors.driverId || drivers.error}
        disabled={!branchId || saving}
      />
    );
  }

  function renderVehicle() {
    if (isEdit) {
      return (
        <Input label="العربية" value={`${day.vehicle?.plateNumber ?? "-"} — ${day.vehicle?.name ?? ""}`} readOnly />
      );
    }
    if (vehicles.error) return <Alert type="error">{vehicles.error}</Alert>;
    return (
      <SearchSelect
        label="العربية"
        required
        value={form.vehicleId}
        onChange={changeVehicle}
        options={vehicleOptions(vehicles.data ?? [])}
        placeholder={vehicles.loading ? "جارٍ التحميل..." : "اختر العربية"}
        error={errors.vehicleId}
        disabled={vehicles.loading || saving}
      />
    );
  }

  return (
    <Modal
      open
      title={isEdit ? `تعديل اليومية ${day.code}` : "فتح يومية"}
      onClose={onClose}
      dirty={dirty}
      cancelLabel="إلغاء"
      closeDisabled={saving}
      footer={
        <Button type="submit" form={FORM_ID} loading={saving}>
          {isEdit ? "حفظ" : "فتح اليومية"}
        </Button>
      }
    >
      <form id={FORM_ID} onSubmit={handleSubmit} noValidate className="grid grid-cols-1 gap-4">
        {topError && <Alert type="error">{topError}</Alert>}
        {renderVehicle()}
        {!isEdit && vehicles.data?.length === 0 && (
          <Alert type="warning">مفيش عربيات «شغالة»: اليومية بتتفتح لعربية حالتها «شغالة» بس</Alert>
        )}
        {isEdit ? (
          <Input label="تاريخ اليومية" value={formatDay(day.dayDate)} readOnly />
        ) : (
          <DateInput
            label="تاريخ اليومية"
            required
            value={form.dayDate}
            onChange={(dayDate, { invalid }) => {
              change({ dayDate });
              setInvalidDate(invalid);
            }}
            error={errors.dayDate}
            disabled={saving}
          />
        )}
        {renderDriver()}
        <Input
          label="عداد أول اليوم (كم)"
          value={form.odometerStart}
          onChange={(event) => change({ odometerStart: event.target.value })}
          inputMode="numeric"
          dir="ltr"
          error={errors.odometerStart}
          disabled={saving}
        />
        <Textarea
          label="ملاحظات"
          value={form.notes}
          onChange={(event) => change({ notes: event.target.value })}
          rows={2}
          error={errors.notes}
          disabled={saving}
        />
        {isEdit && (
          <p className="text-xs text-slate-500">العربية والتاريخ مش بيتغيّروا: لو غلط، احذف اليومية وافتح واحدة جديدة.</p>
        )}
      </form>
    </Modal>
  );
}

export default DayFormModal;
