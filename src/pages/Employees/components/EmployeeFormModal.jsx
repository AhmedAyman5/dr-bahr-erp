// Add + edit form for an employee (موظف), in one modal.
// Usage (render it only while open, so the form starts fresh every time):
//   {formOpen && (
//     <EmployeeFormModal employee={employeeToEdit} branches={branches} defaultBranchId={branchFilter}
//       onClose={closeForm} onSaved={handleSaved} />
//   )}
//   employee = null → add mode, employee = object → edit mode.
//   defaultBranchId → preselected branch in add mode ("" = none).
// Week 7: «رخصة القيادة» (a vehicle's driver: number + expiry, both optional) in a collapsible part like the ETA
// fields (open when one has a value or an error); edit mode also shows «الرصيد» (EmployeeBalance, GET /employees/:id).
import { useState } from "react";
import Alert from "../../../components/ui/Alert";
import Button from "../../../components/ui/Button";
import CollapsibleSection from "../../../components/ui/CollapsibleSection";
import DateInput from "../../../components/ui/DateInput";
import Input from "../../../components/ui/Input";
import Modal from "../../../components/ui/Modal";
import Select from "../../../components/ui/Select";
import { getErrorMessage } from "../../../utils/errors";
import { createEmployee, updateEmployee } from "../employeesApi";
import EmployeeBalance from "./EmployeeBalance";

const FORM_ID = "employee-form";
const LICENSE_NUMBER_MAX = 30;
const LICENSE_KEYS = ["drivingLicenseNumber", "drivingLicenseExpiry"];

// The server's errors of the licence fields (VALIDATION_FAILED) → under the field. Each text covers every case.
const LICENSE_ERRORS = {
  drivingLicenseNumber: `رقم رخصة القيادة من 1 لـ ${LICENSE_NUMBER_MAX} حرف`,
  drivingLicenseExpiry: "تاريخ غير صحيح",
};

// "2025-01-01T00:00:00.000Z" → "2025-01-01" for DateInput (shown as 01/01/2025).
// The date part is used as is (no Date object), so the day never shifts with the time zone.
function toDateInput(value) {
  return value ? value.slice(0, 10) : "";
}

function EmployeeFormModal({ employee, branches, defaultBranchId = "", onClose, onSaved }) {
  const isEdit = Boolean(employee);
  const initialForm = {
    branchId: employee?.branchId ?? defaultBranchId,
    fullName: employee?.fullName ?? "",
    nationalId: employee?.nationalId ?? "",
    jobTitle: employee?.jobTitle ?? "",
    hireDate: toDateInput(employee?.hireDate),
    drivingLicenseNumber: employee?.drivingLicenseNumber ?? "",
    drivingLicenseExpiry: toDateInput(employee?.drivingLicenseExpiry),
  };

  const [form, setForm] = useState(initialForm);
  const [fieldErrors, setFieldErrors] = useState({});
  // true while تاريخ التعيين holds text that is not a real date (DateInput's flag): saving is blocked.
  const [hireDateInvalid, setHireDateInvalid] = useState(false);
  const [licenseExpiryInvalid, setLicenseExpiryInvalid] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const isDirty = Object.keys(initialForm).some((key) => form[key] !== initialForm[key]);

  const branchOptions = branches.map((branch) => ({ value: branch.id, label: branch.name }));
  // Edit mode: the branch may have been deleted since.
  const editBranchName = branches.find((branch) => branch.id === employee?.branchId)?.name ?? "فرع محذوف";

  function handleChange(event) {
    const { name, value } = event.target;
    setForm({ ...form, [name]: value });
    setFieldErrors({ ...fieldErrors, [name]: "" });
  }

  function handleHireDateChange(value, { invalid }) {
    setForm({ ...form, hireDate: value });
    setHireDateInvalid(invalid);
    setFieldErrors({ ...fieldErrors, hireDate: "" });
  }

  function handleLicenseExpiryChange(value, { invalid }) {
    setForm({ ...form, drivingLicenseExpiry: value });
    setLicenseExpiryInvalid(invalid);
    setFieldErrors({ ...fieldErrors, drivingLicenseExpiry: "" });
  }

  function validate() {
    const errors = {};
    if (!isEdit && !form.branchId) errors.branchId = "الفرع مطلوب";
    if (!form.fullName.trim()) errors.fullName = "الاسم بالكامل مطلوب";

    // Optional, but when filled: exactly 14 digits.
    const nationalId = form.nationalId.trim();
    if (nationalId && !/^\d{14}$/.test(nationalId)) {
      errors.nationalId = "الرقم القومي يجب أن يكون 14 رقماً";
    }
    if (hireDateInvalid) errors.hireDate = "تاريخ غير صحيح";
    if (form.drivingLicenseNumber.trim().length > LICENSE_NUMBER_MAX) {
      errors.drivingLicenseNumber = LICENSE_ERRORS.drivingLicenseNumber;
    }
    if (licenseExpiryInvalid) errors.drivingLicenseExpiry = LICENSE_ERRORS.drivingLicenseExpiry;

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    if (!validate()) return;

    setSaving(true);
    try {
      if (isEdit) {
        await updateEmployee(employee.id, form);
      } else {
        await createEmployee(form.branchId, form);
      }
      onSaved(isEdit ? "تم تعديل الموظف بنجاح" : "تمت إضافة الموظف بنجاح");
    } catch (err) {
      // Keep the typed data so the user can fix it and try again. A licence field → under it.
      const { code, field } = err.response?.data || {};
      if (code === "VALIDATION_FAILED" && LICENSE_ERRORS[field]) {
        setFieldErrors({ ...fieldErrors, [field]: LICENSE_ERRORS[field] });
      } else {
        setError(getErrorMessage(err));
      }
      setSaving(false);
    }
  }

  return (
    <Modal
      open
      size="lg"
      title={isEdit ? "تعديل الموظف" : "إضافة موظف"}
      onClose={onClose}
      dirty={isDirty}
      cancelLabel="إلغاء"
      closeDisabled={saving}
      footer={
        <Button type="submit" form={FORM_ID} loading={saving}>
          حفظ
        </Button>
      }
    >
      {error && (
        <Alert type="error" className="mb-4">
          {error}
        </Alert>
      )}

      {/* Two columns on desktop / tablet, one on small screens. */}
      <form id={FORM_ID} onSubmit={handleSubmit} noValidate className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {isEdit ? (
          <>
            <Input label="الكود" value={employee.code} readOnly />
            <div>
              <Input label="الفرع" value={editBranchName} readOnly />
              <p className="mt-1 text-xs text-slate-500">لا يمكن تغيير فرع الموظف</p>
            </div>
            <EmployeeBalance employeeId={employee.id} />
          </>
        ) : (
          <Select
            label="الفرع"
            name="branchId"
            value={form.branchId}
            onChange={handleChange}
            options={branchOptions}
            placeholder="اختر الفرع"
            error={fieldErrors.branchId}
            required
            autoFocus={!defaultBranchId}
          />
        )}
        <Input
          label="الاسم بالكامل"
          name="fullName"
          value={form.fullName}
          onChange={handleChange}
          error={fieldErrors.fullName}
          required
          autoFocus={isEdit || Boolean(defaultBranchId)}
        />
        <Input
          label="الرقم القومي"
          name="nationalId"
          dir="ltr"
          inputMode="numeric"
          value={form.nationalId}
          onChange={handleChange}
          error={fieldErrors.nationalId}
        />
        <Input label="الوظيفة" name="jobTitle" value={form.jobTitle} onChange={handleChange} />
        <DateInput
          label="تاريخ التعيين"
          value={form.hireDate}
          onChange={handleHireDateChange}
          error={fieldErrors.hireDate}
        />
        <CollapsibleSection
          title="رخصة القيادة"
          note="اختياري: لو الموظف سواق عربية"
          defaultOpen={LICENSE_KEYS.some((key) => initialForm[key])}
          forceOpen={LICENSE_KEYS.some((key) => fieldErrors[key])}
          className="sm:col-span-2"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="رقم رخصة القيادة"
              name="drivingLicenseNumber"
              dir="ltr"
              maxLength={LICENSE_NUMBER_MAX}
              value={form.drivingLicenseNumber}
              onChange={handleChange}
              error={fieldErrors.drivingLicenseNumber}
            />
            <DateInput
              label="تاريخ انتهاء الرخصة"
              value={form.drivingLicenseExpiry}
              onChange={handleLicenseExpiryChange}
              error={fieldErrors.drivingLicenseExpiry}
            />
          </div>
        </CollapsibleSection>
      </form>
    </Modal>
  );
}

export default EmployeeFormModal;
