// Add + edit form for an account, in one modal (render it only while open: the form starts fresh every time).
// Usage:
//   {form && (
//     <AccountFormModal account={form.account} parent={form.parent} branchCashNames={branchCashNames}
//       onClose={closeForm} onSaved={handleSaved} onNotFound={handleNotFound} onRefreshLists={refresh} />
//   )}
//   account = object → edit; account = null → add: parent = object (from a row: fixed, read only) or null (from
//   the header: "الحساب الرئيسي" = a SearchSelect of GET /accounts?flat=true).
//   onSaved(message, parentId) (parentId on add: the page opens it) · onNotFound(message): a 404 on edit.
// Error texts live here (not in the global map): one code + field has several meanings, so each text covers them all.
import { useState } from "react";
import Alert from "../../../components/ui/Alert";
import Button from "../../../components/ui/Button";
import Input from "../../../components/ui/Input";
import Modal from "../../../components/ui/Modal";
import SearchSelect from "../../../components/ui/SearchSelect";
import useLoadData from "../../../hooks/useLoadData";
import { VEHICLE_CUSTODY_LOCKED, accountLabel, isVehicleCustody } from "../../../utils/accounts";
import { getErrorMessage } from "../../../utils/errors";
import { ACCOUNT_TYPES, getLabel } from "../../../utils/labels";
import { ACCOUNT_NOT_FOUND, getCashBlock, getParentOptions } from "../accountTree";
import { createAccount, getAccountsFlat, updateAccount } from "../accountsApi";

const FORM_ID = "account-form";
const NAME_MAX_LENGTH = 150;

const NAME_ERROR = "اسم الحساب مطلوب (150 حرفًا بحد أقصى)";
const PARENT_REQUIRED = "اختر الحساب الرئيسي";
const PARENT_BLOCKED =
  "لا يمكن إضافة حساب تحت هذا الحساب: عليه قيود، أو حساب نظام، أو خزنة فرع، أو عهدة عربية، أو انتهت الأكواد المتاحة تحته";
const PARENT_MISSING = "الحساب الرئيسي غير موجود أو محذوف";
const CASH_BLOCKED = "لا يمكن تعديل «خزنة / بنك» على هذا الحساب (حساب نظام أو رئيسي أو خزنة فرع أو عهدة عربية)";

// A field error the server sent, as { field, text } (null = not one of this form's fields). record = the account
// the error is about (the edited one, or the chosen parent on add): a vehicle's custody (Week 7) gets its own text.
function getFieldError(err, record) {
  const { code, field } = err?.response?.data ?? {};
  if (code === "BAD_REQUEST" && (field === "parentId" || field === "isCash") && isVehicleCustody(record)) {
    return { field, text: VEHICLE_CUSTODY_LOCKED };
  }
  if (field === "parentId") {
    if (code === "BAD_REQUEST") return { field, text: PARENT_BLOCKED };
    if (code === "DOES_NOT_EXIST") return { field, text: PARENT_MISSING };
    if (code === "VALIDATION_FAILED") return { field, text: PARENT_REQUIRED };
  }
  if (field === "name" && code === "VALIDATION_FAILED") return { field, text: NAME_ERROR };
  if (field === "isCash" && code === "BAD_REQUEST") return { field, text: CASH_BLOCKED };
  return null;
}

function AccountFormModal({ account, parent, branchCashNames, onClose, onSaved, onNotFound, onRefreshLists }) {
  const isEdit = Boolean(account);
  const choosesParent = !isEdit && !parent;
  const initialForm = { name: account?.name ?? "", parentId: parent?.id ?? "", isCash: account?.isCash ?? false };

  // The parent list: only when the user chooses the parent (header button).
  const parents = useLoadData(async () => (choosesParent ? getAccountsFlat() : null), [choosesParent]);
  const parentAccounts = parents.data ?? [];

  const [form, setForm] = useState(initialForm);
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  // Edit: only the changed fields are sent; nothing changed → حفظ disabled.
  const changes = {};
  if (isEdit && form.name.trim() !== account.name) changes.name = form.name.trim();
  if (isEdit && form.isCash !== account.isCash) changes.isCash = form.isCash;
  const hasChanges = Object.keys(changes).length > 0;
  const isDirty = form.name !== initialForm.name || form.parentId !== initialForm.parentId || form.isCash !== initialForm.isCash;

  const cashBlock = isEdit ? getCashBlock(account, branchCashNames) : "";
  const chosenParent = parent ?? parentAccounts.find((item) => item.id === form.parentId);
  const typeText = chosenParent ? getLabel(ACCOUNT_TYPES, chosenParent.type) : "يُحدد من الحساب الرئيسي";

  function setField(name, value) {
    setForm({ ...form, [name]: value });
    setFieldErrors({ ...fieldErrors, [name]: "" });
  }

  function validate() {
    const errors = {};
    const name = form.name.trim();
    if (!name || name.length > NAME_MAX_LENGTH) errors.name = NAME_ERROR;
    if (!isEdit && !form.parentId) errors.parentId = PARENT_REQUIRED;
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }

  function handleServerError(err) {
    if (isEdit && err?.response?.status === 404) {
      onNotFound(ACCOUNT_NOT_FOUND);
      return;
    }
    const fieldError = getFieldError(err, isEdit ? account : chosenParent);
    if (!fieldError) {
      setError(getErrorMessage(err));
      return;
    }
    setFieldErrors({ ...fieldErrors, [fieldError.field]: fieldError.text });
    if (fieldError.text === PARENT_MISSING) {
      // The parent is gone: clear the choice (header button) + reload the lists (the modal stays open).
      if (choosesParent) {
        setForm({ ...form, parentId: "" });
        parents.refresh();
      }
      onRefreshLists();
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    if (!validate() || (isEdit && !hasChanges)) return;

    setSaving(true);
    try {
      if (isEdit) {
        await updateAccount(account.id, changes);
        onSaved(`تم تعديل الحساب ${account.code}`, null);
      } else {
        const created = await createAccount(form);
        onSaved(`تمت إضافة الحساب ${accountLabel(created)}`, form.parentId);
      }
    } catch (err) {
      // Keep the typed data so the user can fix it and try again.
      handleServerError(err);
      setSaving(false);
    }
  }

  function renderParentField() {
    if (!choosesParent) {
      return <Input label="الحساب الرئيسي" value={accountLabel(parent)} error={fieldErrors.parentId} readOnly />;
    }
    if (parents.error) {
      return (
        <Alert type="error">
          {parents.error}{" "}
          <button type="button" onClick={parents.reload} className="font-medium underline">
            إعادة المحاولة
          </button>
        </Alert>
      );
    }
    return (
      <SearchSelect
        label="الحساب الرئيسي"
        required
        value={form.parentId}
        onChange={(value) => setField("parentId", value)}
        options={getParentOptions(parentAccounts, branchCashNames)}
        placeholder={parents.loading ? "جارٍ التحميل..." : "ابحث بالكود أو الاسم"}
        disabled={parents.loading}
        error={fieldErrors.parentId}
      />
    );
  }

  return (
    <Modal
      open
      title={isEdit ? `تعديل الحساب ${account.code}` : "إضافة حساب"}
      onClose={onClose}
      dirty={isDirty}
      cancelLabel="إلغاء"
      closeDisabled={saving}
      footer={
        <Button type="submit" form={FORM_ID} loading={saving} disabled={isEdit && !hasChanges}>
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
        {isEdit ? (
          <div className="grid grid-cols-2 gap-4">
            <Input label="كود الحساب" value={account.code} dir="ltr" readOnly />
            <Input label="النوع" value={getLabel(ACCOUNT_TYPES, account.type)} readOnly />
          </div>
        ) : (
          <>
            {renderParentField()}
            <p className="text-sm text-slate-500">الكود: يتولد تلقائيًا · النوع: {typeText}</p>
          </>
        )}

        <Input
          label="اسم الحساب"
          value={form.name}
          onChange={(event) => setField("name", event.target.value)}
          error={fieldErrors.name}
          maxLength={NAME_MAX_LENGTH}
          required
          autoFocus
        />

        <div>
          <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
            <input
              type="checkbox"
              checked={form.isCash}
              disabled={Boolean(cashBlock)}
              onChange={(event) => setField("isCash", event.target.checked)}
              className="h-4 w-4 rounded border-slate-300 accent-primary focus-visible:ring-2 focus-visible:ring-primary/40"
            />
            خزنة / بنك
          </label>
          <p className="mt-1 text-xs text-slate-500">يظهر في قائمة الخزن والبنوك في سندات القبض والصرف</p>
          {cashBlock && <p className="mt-1 text-xs text-slate-500">لا يمكن تغييره: {cashBlock}</p>}
          {fieldErrors.isCash && <p className="mt-1 text-xs text-red-600">{fieldErrors.isCash}</p>}
        </div>
      </form>
    </Modal>
  );
}

export default AccountFormModal;
