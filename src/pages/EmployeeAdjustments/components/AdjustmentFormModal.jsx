// Add / edit a bonus or a penalty (one modal, attendance.manage): الموظف · الشهر · مكافأة / جزاء · «مبلغ» / «أيام» with
// ONE input (exactly one of amount / days is sent) · السبب. A DOES_NOT_EXIST employee clears the choice and
// refreshes the lists; the month lock is shown under الشهر, with «افتح المسير» (the POSTED payroll of that month).
// Usage: {formState && <AdjustmentFormModal adjustment={formState.adjustment} employees onClose onSaved onRefreshLists />}
import { useState } from "react";
import Alert from "../../../components/ui/Alert";
import Button from "../../../components/ui/Button";
import Input from "../../../components/ui/Input";
import Modal from "../../../components/ui/Modal";
import PageLink from "../../../components/ui/PageLink";
import MonthInput from "../../../components/ui/MonthInput";
import RadioCards from "../../../components/ui/RadioCards";
import SearchSelect from "../../../components/ui/SearchSelect";
import Textarea from "../../../components/ui/Textarea";
import { createAdjustment, updateAdjustment } from "../employeeAdjustmentsApi";
import {
  MAX_REASON,
  getInitialForm,
  getSaveError,
  isFormDirty,
  lockedMonthOf,
  lockedPayrollPath,
  validateForm,
} from "../adjustmentForm";

const FORM_ID = "adjustment-form";
const TYPE_OPTIONS = [
  { value: "BONUS", label: "مكافأة", hint: "بتتضاف على مرتب الشهر" },
  { value: "PENALTY", label: "جزاء", hint: "بيتخصم من مرتب الشهر" },
];
const MODE_OPTIONS = [
  { value: "amount", label: "مبلغ", hint: "مبلغ ثابت بالعملة الأساسية" },
  { value: "days", label: "أيام", hint: "عدد أيام × أجر يوم الموظف في المسير" },
];

function AdjustmentFormModal({ adjustment, employees, onClose, onSaved, onRefreshLists }) {
  const isEdit = Boolean(adjustment);
  const [initial] = useState(() => getInitialForm(adjustment));
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [lockPath, setLockPath] = useState(""); // the month lock: the payroll to open

  const employeeOptions = employees.map((employee) => ({ value: employee.id, label: employee.fullName, sub: employee.code }));

  function change(changes) {
    setForm({ ...form, ...changes });
    const cleared = { ...errors };
    for (const key of Object.keys(changes)) delete cleared[key === "mode" ? "value" : key];
    setErrors(cleared);
    if (changes.month || changes.employeeId) setLockPath("");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    const found = validateForm(form);
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSaving(true);
    try {
      const saved = isEdit ? await updateAdjustment(adjustment.id, form) : await createAdjustment(form);
      const kind = saved.type === "PENALTY" ? "الجزاء" : "المكافأة";
      onSaved(`تم حفظ ${kind} — ${saved.employee?.fullName ?? ""}`);
    } catch (err) {
      const { field, message, locked } = getSaveError(err);
      if (field) setErrors({ ...errors, [field]: message });
      else setError(message);
      if (locked) {
        const employee = employees.find((item) => item.id === form.employeeId) ?? adjustment?.employee;
        setLockPath(lockedPayrollPath(employee?.branchId, lockedMonthOf(err, form.month)));
      }
      if (field === "employeeId" && err.response?.data?.code === "DOES_NOT_EXIST") {
        setForm({ ...form, employeeId: "" });
        onRefreshLists();
      }
      setSaving(false);
    }
  }

  return (
    <Modal
      open
      size="lg"
      title={isEdit ? "تعديل مكافأة / جزاء" : "مكافأة أو جزاء جديد"}
      onClose={onClose}
      dirty={isFormDirty(form, initial)}
      cancelLabel="إلغاء"
      closeDisabled={saving}
      footer={
        <Button type="submit" form={FORM_ID} loading={saving}>
          حفظ
        </Button>
      }
    >
      <form id={FORM_ID} onSubmit={handleSubmit} noValidate className="space-y-4">
        {error && <Alert type="error">{error}</Alert>}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <SearchSelect
            label="الموظف"
            required
            value={form.employeeId}
            onChange={(value) => change({ employeeId: value })}
            options={employeeOptions}
            placeholder="ابحث بالاسم أو الكود"
            missingLabel={adjustment?.employee ? `${adjustment.employee.fullName} (محذوف)` : undefined}
            error={errors.employeeId}
          />
          <MonthInput
            label="الشهر"
            required
            value={form.month}
            onChange={(month) => change({ month })}
            error={errors.month}
          />
        </div>
        {lockPath && (
          <p className="-mt-2 text-sm">
            <PageLink to={lockPath} fallback={null} className="font-semibold text-primary underline">
              افتح المسير
            </PageLink>
          </p>
        )}
        <RadioCards legend="النوع" name="adjustment-type" options={TYPE_OPTIONS} value={form.type} onChange={(type) => change({ type })} required />
        <RadioCards legend="الحساب" name="adjustment-mode" options={MODE_OPTIONS} value={form.mode} onChange={(mode) => change({ mode })} required />
        <Input
          label={form.mode === "days" ? "عدد الأيام" : "المبلغ"}
          required
          dir="ltr"
          inputMode="decimal"
          value={form.value}
          onChange={(event) => change({ value: event.target.value })}
          error={errors.value}
          className="sm:w-1/2"
        />
        <Textarea
          label="السبب"
          required
          rows={2}
          maxLength={MAX_REASON}
          value={form.reason}
          onChange={(event) => change({ reason: event.target.value })}
          error={errors.reason}
        />
      </form>
    </Modal>
  );
}

export default AdjustmentFormModal;
