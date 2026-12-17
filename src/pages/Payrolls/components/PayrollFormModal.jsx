// «مسير جديد» + «تعديل» of a DRAFT payroll (ONE modal, payroll.create; PART 3 B / payroll.txt B1, B4):
//   new   الفرع* (a scoped user: his, locked) · الشهر* (last month to start, never after this month) · تاريخ الصرف ·
//         الصرف من · ملاحظات (the last 3 may stay empty in the draft). No employee is picked: the server takes every
//         employee of the branch with a basic salary and answers the whole payroll already computed.
//   edit  الفرع / الشهر read only (they never change: delete the draft and make another) + the 3 others; the PATCH
//         sends ONLY the changed ones (an emptied one = null).
// A DOES_NOT_EXIST branch / cash box clears that choice and reloads the lists.
// Usage: {formState && <PayrollFormModal payroll={null | payroll} branches cashAccounts={[…] | null} startBranchId
//          onClose onSaved={(saved) => …} onRefreshLists />}
import { useState } from "react";
import Alert from "../../../components/ui/Alert";
import Button from "../../../components/ui/Button";
import DateInput from "../../../components/ui/DateInput";
import Modal from "../../../components/ui/Modal";
import MonthInput from "../../../components/ui/MonthInput";
import Select from "../../../components/ui/Select";
import Textarea from "../../../components/ui/Textarea";
import useSessionUser from "../../../hooks/useSessionUser";
import { accountLabel } from "../../../utils/accounts";
import { NO_BRANCH_TEXT, isScopedWithoutBranch } from "../../../utils/branchScope";
import { currentMonth } from "../../../utils/dates";
import { withMissing } from "../../../utils/documents";
import { isBranchScoped } from "../../../utils/permissions";
import { createPayroll, updatePayroll } from "../payrollsApi";
import {
  NOTES_MAX,
  getChangedFields,
  getFormError,
  getInitialForm,
  isFormDirty,
  payrollAccounts,
  validateForm,
} from "../payrollHelpers";

const FORM_ID = "payroll-form";
// A choice that no longer exists (DOES_NOT_EXIST): what to clear (the lists are then loaded again).
const CLEAR_ON_MISSING = { branchId: { branchId: "" }, cashAccountId: { cashAccountId: "" } };

function PayrollFormModal({ payroll, branches, cashAccounts, startBranchId, onClose, onSaved, onRefreshLists }) {
  const user = useSessionUser();
  const scoped = isBranchScoped(user);
  const noBranch = scoped && isScopedWithoutBranch(user);
  const isEdit = Boolean(payroll);
  const [initial] = useState(() => getInitialForm(payroll, startBranchId));
  const [form, setForm] = useState(initial);
  const [invalidPayDate, setInvalidPayDate] = useState(false);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const dirty = isFormDirty(form, initial) || invalidPayDate;
  const branch = withMissing(
    branches.map((item) => ({ value: item.id, label: item.name })),
    form.branchId,
    payroll?.branch?.name,
  );
  const account = withMissing(
    payrollAccounts(cashAccounts ?? []).map((item) => ({ value: item.id, label: accountLabel(item) })),
    form.cashAccountId,
    payroll?.cashAccount?.name,
  );

  function change(changes) {
    setForm({ ...form, ...changes });
    const cleared = { ...errors };
    for (const key of Object.keys(changes)) delete cleared[key];
    setErrors(cleared);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    const found = validateForm(form, invalidPayDate);
    setErrors(found);
    if (Object.keys(found).length > 0 || noBranch) return;

    setSaving(true);
    try {
      const saved = isEdit ? await updatePayroll(payroll.id, getChangedFields(form, initial)) : await createPayroll(form);
      onSaved(saved);
    } catch (err) {
      const { field, message } = getFormError(err);
      if (field) setErrors({ ...errors, [field]: message });
      else setError(message);
      if (field && err.response?.data?.code === "DOES_NOT_EXIST" && CLEAR_ON_MISSING[field]) {
        setForm({ ...form, ...CLEAR_ON_MISSING[field] });
        onRefreshLists();
      }
      setSaving(false);
    }
  }

  return (
    <Modal
      open
      size="lg"
      title={isEdit ? `تعديل المسير ${payroll.code}` : "مسير جديد"}
      onClose={onClose}
      dirty={dirty}
      cancelLabel="إلغاء"
      closeDisabled={saving}
      footer={
        <Button type="submit" form={FORM_ID} loading={saving} disabled={noBranch || (isEdit && !dirty)}>
          {isEdit ? "حفظ" : "احسب المسير"}
        </Button>
      }
    >
      <form id={FORM_ID} onSubmit={handleSubmit} noValidate className="space-y-4">
        {noBranch && <Alert type="warning">{NO_BRANCH_TEXT}</Alert>}
        {error && <Alert type="error">{error}</Alert>}
        {!isEdit && (
          <p className="text-sm text-slate-600">
            مش هتختار موظفين: المسير بياخد كل موظفين الفرع اللي ليهم مرتب أساسي، وبيحسب مرتب كل واحد من الحضور
            والمكافآت والجزاءات والسلف.
          </p>
        )}
        <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2">
          <Select
            label="الفرع"
            required
            value={form.branchId}
            onChange={(event) => change({ branchId: event.target.value })}
            options={branch.options}
            placeholder="اختار الفرع"
            error={errors.branchId}
            readOnly={isEdit || scoped}
            disabled={isEdit || scoped}
          />
          <MonthInput
            label="الشهر"
            required
            max={currentMonth()}
            value={form.month}
            onChange={(month) => change({ month })}
            error={errors.month}
            disabled={isEdit}
          />
          <DateInput
            label="تاريخ الصرف"
            value={form.payDate}
            onChange={(value, { invalid }) => {
              setInvalidPayDate(invalid);
              change({ payDate: value });
            }}
            error={errors.payDate}
          />
          {cashAccounts ? (
            <Select
              label="الصرف من"
              value={form.cashAccountId}
              onChange={(event) => change({ cashAccountId: event.target.value })}
              options={account.options}
              placeholder="اختار خزنة أو بنك"
              error={errors.cashAccountId}
              selectClassName={account.missing ? "text-slate-400" : ""}
            />
          ) : (
            <p className="text-sm text-amber-700 sm:pt-7">مش مسموح لك تشوف الخزن والبنوك: كلّم المدير</p>
          )}
        </div>
        <p className="text-xs text-slate-500">
          تاريخ الصرف والخزنة ممكن يفضلوا فاضيين في المسودة، بس لازم يتحددوا قبل «صرف الرواتب».
        </p>
        <Textarea
          label="ملاحظات"
          rows={2}
          maxLength={NOTES_MAX}
          value={form.notes}
          onChange={(event) => change({ notes: event.target.value })}
          error={errors.notes}
        />
      </form>
    </Modal>
  );
}

export default PayrollFormModal;
