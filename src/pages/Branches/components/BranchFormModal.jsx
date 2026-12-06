// Add + edit form for a branch, in one modal.
// Usage (render it only while open, so the form starts fresh every time):
//   {formOpen && (
//     <BranchFormModal branch={branchToEdit} cashAccounts={cashAccounts} onClose={closeForm}
//       onSaved={handleSaved} onRefreshLists={refresh} />
//   )}
//   branch = null → add mode, branch = object → edit mode.
//   cashAccounts = GET /accounts/cash (null when it failed to load). "خزنة الفرع" is shown in EDIT mode only
//   (POST /branch refuses cashAccountId) and sent only when changed.
import { useState } from "react";
import Alert from "../../../components/ui/Alert";
import Button from "../../../components/ui/Button";
import Input from "../../../components/ui/Input";
import Modal from "../../../components/ui/Modal";
import Select from "../../../components/ui/Select";
import { accountLabel, branchCashId } from "../../../utils/accounts";
import { getErrorMessage } from "../../../utils/errors";
import { createBranch, updateBranch } from "../branchesApi";
import { branchCashAccountText } from "../cashAccounts";

const FORM_ID = "branch-form";

// cashAccountId errors (texts for this form only, not the global map).
const CASH_ACCOUNT_ERRORS = {
  BAD_REQUEST: "خزنة الفرع يجب أن تكون حسابًا فرعيًا من نوع خزنة / بنك",
  DOES_NOT_EXIST: "الحساب المختار غير موجود أو محذوف",
};

// The error code when the server refused cashAccountId, else "".
function getCashAccountErrorCode(err) {
  const body = err?.response?.data;
  return body?.field === "cashAccountId" && CASH_ACCOUNT_ERRORS[body.code] ? body.code : "";
}

function BranchFormModal({ branch, cashAccounts, onClose, onSaved, onRefreshLists }) {
  const isEdit = Boolean(branch);
  const initialForm = {
    name: branch?.name ?? "",
    address: branch?.address ?? "",
    cashAccountId: isEdit ? branchCashId(branch) : "",
  };
  // No cash list (empty / failed to load) → the field is read only and never sent.
  const canChooseCash = isEdit && cashAccounts?.length > 0;

  const [form, setForm] = useState(initialForm);
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const cashChanged = canChooseCash && form.cashAccountId !== initialForm.cashAccountId;
  const isDirty = form.name !== initialForm.name || form.address !== initialForm.address || cashChanged;

  function handleChange(event) {
    const { name, value } = event.target;
    setForm({ ...form, [name]: value });
    setFieldErrors({ ...fieldErrors, [name]: "" });
  }

  function validate() {
    const errors = {};
    const name = form.name.trim();
    if (!name) errors.name = "الاسم مطلوب";
    else if (name.length < 2) errors.name = "الاسم يجب أن يكون حرفين على الأقل";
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
        // cashAccountId only when changed (undefined = not sent).
        await updateBranch(branch.id, form, cashChanged ? form.cashAccountId : undefined);
      } else {
        await createBranch(form);
      }
      onSaved(isEdit ? "تم تعديل الفرع بنجاح" : "تمت إضافة الفرع بنجاح");
    } catch (err) {
      // Keep the typed data so the user can fix it and try again.
      const cashErrorCode = getCashAccountErrorCode(err);
      if (cashErrorCode) {
        setFieldErrors({ ...fieldErrors, cashAccountId: CASH_ACCOUNT_ERRORS[cashErrorCode] });
        if (cashErrorCode === "DOES_NOT_EXIST") {
          // The account is gone: back to the starting choice + reload the cash list (the modal stays open).
          setForm({ ...form, cashAccountId: initialForm.cashAccountId });
          onRefreshLists();
        }
      } else {
        setError(getErrorMessage(err));
      }
      setSaving(false);
    }
  }

  return (
    <Modal
      open
      title={isEdit ? "تعديل الفرع" : "إضافة فرع"}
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

      <form id={FORM_ID} onSubmit={handleSubmit} noValidate className="space-y-4">
        {isEdit && <Input label="الكود" value={branch.code} readOnly />}
        <Input
          label="الاسم"
          name="name"
          value={form.name}
          onChange={handleChange}
          error={fieldErrors.name}
          required
          autoFocus
        />
        <Input label="العنوان" name="address" value={form.address} onChange={handleChange} />
        {isEdit && (
          <div>
            {canChooseCash ? (
              <Select
                label="خزنة الفرع"
                name="cashAccountId"
                value={form.cashAccountId}
                onChange={handleChange}
                options={cashAccounts.map((account) => ({ value: account.id, label: accountLabel(account) }))}
                error={fieldErrors.cashAccountId}
              />
            ) : (
              <Input label="خزنة الفرع" value={branchCashAccountText(branch, cashAccounts)} readOnly />
            )}
            <p className="mt-1 text-xs text-slate-500">الفلوس المدفوعة مع فواتير هذا الفرع تدخل هذه الخزنة</p>
          </div>
        )}
      </form>
    </Modal>
  );
}

export default BranchFormModal;
