// Add + edit form for a branch, in one modal.
// Usage (render it only while open, so the form starts fresh every time):
//   {formOpen && (
//     <BranchFormModal branch={branchToEdit} cashAccounts={cashAccounts} onClose={closeForm}
//       onSaved={handleSaved} onRefreshLists={refresh} />
//   )}
//   branch = null → add mode, branch = object → edit mode.
//   cashAccounts = GET /accounts/cash (null when it failed to load). "خزنة الفرع" is shown in EDIT mode only
//   (POST /branch refuses cashAccountId) and sent only when changed.
//   Week 5: the optional ETA fields in a CollapsibleSection (utils/eta.js), open when one has a value.
import { useState } from "react";
import Alert from "../../../components/ui/Alert";
import Button from "../../../components/ui/Button";
import CollapsibleSection from "../../../components/ui/CollapsibleSection";
import Input from "../../../components/ui/Input";
import Modal from "../../../components/ui/Modal";
import Select from "../../../components/ui/Select";
import { accountLabel, branchCashId, isVehicleCustody } from "../../../utils/accounts";
import { getErrorMessage } from "../../../utils/errors";
import {
  ETA_ADDRESS_FIELDS,
  ETA_ADDRESS_KEYS,
  ETA_SECTION_NOTE,
  ETA_SECTION_TITLE,
  ETA_TEXT_MAX,
  etaInitialValues,
  getEtaFieldError,
  hasAnyValue,
} from "../../../utils/eta";
import { createBranch, updateBranch } from "../branchesApi";
import { branchCashAccountText } from "../cashAccounts";

const FORM_ID = "branch-form";
const ETA_KEYS = ["etaBranchCode", ...ETA_ADDRESS_KEYS];

// cashAccountId errors (texts for this form only, not the global map).
const CASH_ACCOUNT_ERRORS = {
  // (A vehicle's custody is refused with the same pair, Week 7 0.4: never offered, see branchCashOptions.)
  BAD_REQUEST: "خزنة الفرع يجب أن تكون حسابًا فرعيًا من نوع خزنة / بنك، ومش عهدة عربية",
  DOES_NOT_EXIST: "الحساب المختار غير موجود أو محذوف",
};

// The error code when the server refused cashAccountId, else "".
function getCashAccountErrorCode(err) {
  const body = err?.response?.data;
  return body?.field === "cashAccountId" && CASH_ACCOUNT_ERRORS[body.code] ? body.code : "";
}

// "خزنة الفرع" offers every cash account but a vehicle's custody (Week 7: the server refuses it, 0.4).
function branchCashOptions(cashAccounts) {
  return cashAccounts
    .filter((account) => !isVehicleCustody(account))
    .map((account) => ({ value: account.id, label: accountLabel(account) }));
}

function BranchFormModal({ branch, cashAccounts, onClose, onSaved, onRefreshLists }) {
  const isEdit = Boolean(branch);
  const initialForm = {
    name: branch?.name ?? "",
    address: branch?.address ?? "",
    cashAccountId: isEdit ? branchCashId(branch) : "",
    ...etaInitialValues(branch, ETA_KEYS),
  };
  // No cash list (empty / failed to load) → the field is read only and never sent.
  const canChooseCash = isEdit && cashAccounts?.length > 0;

  const [form, setForm] = useState(initialForm);
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const cashChanged = canChooseCash && form.cashAccountId !== initialForm.cashAccountId;
  const textChanged = ["name", "address", ...ETA_KEYS].some((key) => form[key] !== initialForm[key]);
  const isDirty = textChanged || cashChanged;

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
      const etaError = getEtaFieldError(err);
      if (etaError) {
        setFieldErrors({ ...fieldErrors, [etaError.field]: etaError.message });
      } else if (cashErrorCode) {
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
                options={branchCashOptions(cashAccounts)}
                error={fieldErrors.cashAccountId}
              />
            ) : (
              <Input label="خزنة الفرع" value={branchCashAccountText(branch, cashAccounts)} readOnly />
            )}
            <p className="mt-1 text-xs text-slate-500">الفلوس المدفوعة مع فواتير هذا الفرع تدخل هذه الخزنة</p>
          </div>
        )}
        <CollapsibleSection
          title={ETA_SECTION_TITLE}
          note={ETA_SECTION_NOTE}
          defaultOpen={hasAnyValue(initialForm, ETA_KEYS)}
          forceOpen={ETA_KEYS.some((key) => fieldErrors[key])}
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="كود الفرع عند المصلحة"
              name="etaBranchCode"
              dir="ltr"
              maxLength={20}
              value={form.etaBranchCode}
              onChange={handleChange}
              error={fieldErrors.etaBranchCode}
            />
            {ETA_ADDRESS_FIELDS.map((field) => (
              <Input
                key={field.name}
                label={field.label}
                name={field.name}
                maxLength={ETA_TEXT_MAX}
                value={form[field.name]}
                onChange={handleChange}
                error={fieldErrors[field.name]}
              />
            ))}
          </div>
        </CollapsibleSection>
      </form>
    </Modal>
  );
}

export default BranchFormModal;
