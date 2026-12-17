// «بيانات المرتب» of one employee (Week 11, FRONTEND_WEEK11_READ_FIRST 0.4 + PART 1 A, hr.txt A): opened from the
// row action of the employees list (payroll.view). GET /employees/:id/salary → 3 money inputs: المرتب الأساسي ·
// البدل الثابت · التأمينات (his monthly share, a fixed amount). حفظ (payroll.create only; without it the numbers are
// read only) = PATCH /employees/:id/salary with ONLY the changed numbers. The salary is confidential: it is in no
// /employees answer and never sent in the employee's own PATCH.
// Usage: {salaryEmployee && <EmployeeSalaryModal employee={salaryEmployee} onClose={…} onSaved={(message) => …} />}
import { useState } from "react";
import Alert from "../../../components/ui/Alert";
import Button from "../../../components/ui/Button";
import ErrorState from "../../../components/ui/ErrorState";
import Input from "../../../components/ui/Input";
import LoadingState from "../../../components/ui/LoadingState";
import Modal from "../../../components/ui/Modal";
import useLoadData from "../../../hooks/useLoadData";
import useSessionUser from "../../../hooks/useSessionUser";
import { getErrorMessage, isNotFoundError } from "../../../utils/errors";
import { validateMoney, toMoneyNumber } from "../../../utils/money";
import { hasPermission } from "../../../utils/permissions";
import { getEmployeeSalary, updateEmployeeSalary } from "../employeesApi";

const FORM_ID = "employee-salary-form";
const FIELDS = [
  { name: "basicSalary", label: "المرتب الأساسي", hint: "لو المرتب الأساسي صفر الموظف مش هيظهر في مسير الرواتب" },
  { name: "allowance", label: "البدل الثابت", hint: "بيتضاف للمرتب كل شهر، وبيدخل في أجر اليوم" },
  { name: "insuranceDeduction", label: "التأمينات", hint: "نصيب الموظف بس: مبلغ ثابت بيتخصم كل شهر" },
];
const MONEY_ERROR = "المبلغ صفر أو أكتر، برقمين عشريين بالكتير";
const FORBIDDEN_TEXT = "مش مسموح لك تشوف المرتبات";
const NOT_FOUND_TEXT = "الموظف غير موجود أو محذوف";

// The server's "3000.00" → "3000" (the typed text of a money input).
function toText(value) {
  const number = Number(value);
  return Number.isFinite(number) ? String(number) : "0";
}

// The salary (403 / 404 become texts the modal shows instead of a retry).
async function loadSalary(id) {
  try {
    return { salary: await getEmployeeSalary(id), problem: "" };
  } catch (err) {
    if (err.response?.status === 403) return { salary: null, problem: FORBIDDEN_TEXT };
    if (isNotFoundError(err)) return { salary: null, problem: NOT_FOUND_TEXT };
    throw err;
  }
}

// The 3 inputs, started from the loaded salary (rendered once it is there: no "copy into state" effect).
function SalaryForm({ employee, salary, canEdit, onSaving, onSaved, onDirtyChange }) {
  const saved = Object.fromEntries(FIELDS.map(({ name }) => [name, toText(salary[name])]));
  const [form, setForm] = useState(saved);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState("");

  // A number differs from the saved one (empty = 0).
  const changed = FIELDS.map(({ name }) => name).filter((name) => toMoneyNumber(form[name]) !== Number(saved[name]));

  function change(name, value) {
    const next = { ...form, [name]: value };
    setForm(next);
    setErrors({ ...errors, [name]: "" });
    onDirtyChange(FIELDS.some((field) => next[field.name] !== saved[field.name]));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    const found = {};
    for (const { name } of FIELDS) if (validateMoney(form[name], { min: 0 })) found[name] = MONEY_ERROR;
    setErrors(found);
    if (Object.keys(found).length > 0 || changed.length === 0) return;

    onSaving(true);
    try {
      const body = Object.fromEntries(changed.map((name) => [name, toMoneyNumber(form[name])]));
      await updateEmployeeSalary(employee.id, body);
      onSaved(`تم حفظ بيانات مرتب ${employee.fullName}`);
    } catch (err) {
      const { code, field } = err.response?.data || {};
      if (code === "VALIDATION_FAILED" && FIELDS.some(({ name }) => name === field)) {
        setErrors({ ...errors, [field]: MONEY_ERROR });
      } else if (err.response?.status === 403) {
        setError("مش مسموح لك تعدّل المرتبات");
      } else {
        setError(isNotFoundError(err) ? NOT_FOUND_TEXT : getErrorMessage(err));
      }
      onSaving(false);
    }
  }

  return (
    <form id={FORM_ID} onSubmit={handleSubmit} noValidate>
      {error && (
        <Alert type="error" className="mb-4">
          {error}
        </Alert>
      )}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {FIELDS.map(({ name, label, hint }) => (
          <div key={name}>
            <Input
              label={label}
              dir="ltr"
              inputMode="decimal"
              value={form[name]}
              onChange={(event) => change(name, event.target.value)}
              error={errors[name]}
              readOnly={!canEdit}
              autoFocus={canEdit && name === "basicSalary"}
            />
            {!errors[name] && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
          </div>
        ))}
      </div>
      <p className="mt-4 text-xs text-slate-500">
        المبالغ بالعملة الأساسية، في الشهر. مسير الرواتب اللي اتعمل قبل كده محتفظ بالمرتب القديم لحد ما يتحسب تاني.
      </p>
    </form>
  );
}

function EmployeeSalaryModal({ employee, onClose, onSaved }) {
  const canEdit = hasPermission(useSessionUser(), "payroll.create");
  const { data, loading, error, reload } = useLoadData(() => loadSalary(employee.id), [employee.id]);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const ready = !loading && !error && data?.salary;

  function renderContent() {
    if (loading) return <LoadingState message="جارٍ تحميل بيانات المرتب..." />;
    if (error) return <ErrorState message={error} onRetry={reload} />;
    if (data.problem) return <Alert type="warning">{data.problem}</Alert>;
    return (
      <SalaryForm
        employee={employee}
        salary={data.salary}
        canEdit={canEdit}
        onSaving={setSaving}
        onSaved={onSaved}
        onDirtyChange={setDirty}
      />
    );
  }

  return (
    <Modal
      open
      size="lg"
      title={`بيانات المرتب — ${employee.fullName}`}
      onClose={onClose}
      dirty={dirty}
      cancelLabel={canEdit && ready ? "إلغاء" : "إغلاق"}
      closeDisabled={saving}
      footer={
        canEdit &&
        ready && (
          <Button type="submit" form={FORM_ID} loading={saving} disabled={!dirty}>
            حفظ
          </Button>
        )
      }
    >
      {renderContent()}
    </Modal>
  );
}

export default EmployeeSalaryModal;
