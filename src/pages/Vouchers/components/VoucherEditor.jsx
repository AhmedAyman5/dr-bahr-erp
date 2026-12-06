// The voucher form (new + edit) as a full page: the card "بيانات السند" + a sticky save bar. Rendered by VoucherForm
// once its data is loaded, so the form state starts from it directly. A save always makes / keeps a DRAFT (ترحيل is
// on the details page).
//
// - The cash box follows the branch (its cashAccountId, else 1101) until the user picks one by hand.
// - Changing the party type clears the party; a cash box equal to the chosen ACCOUNT party clears that account.
// - Unsaved changes: a Sidebar link / back button asks first (useUnsavedChanges); a successful save leaves without
//   asking → the details page with a success message (router state).
// - Server errors (CLAUDE.md order): INVALID_STATUS → the top alert + "عرض التفاصيل" · a field → under it (this
//   page's texts: voucherFormHelpers.getVoucherErrorMessage) · DOES_NOT_EXIST clears that choice + reloads the lists.
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import FormSaveBar from "../../../components/documents/FormSaveBar";
import SaveErrorAlert from "../../../components/documents/SaveErrorAlert";
import UnsavedChangesDialog from "../../../components/ui/UnsavedChangesDialog";
import useUnsavedChanges from "../../../hooks/useUnsavedChanges";
import {
  CLEAR_ON_MISSING,
  FORM_FIELDS,
  branchCashAccountId,
  getInitialForm,
  getVoucherErrorMessage,
  isFormDirty,
  validateForm,
} from "../voucherFormHelpers";
import { createVoucher, updateVoucher } from "../vouchersApi";
import VoucherFields from "./VoucherFields";

const FORM_ID = "voucher-form";
const CHECK_FIELDS = "راجع الحقول المحددة باللون الأحمر";

function VoucherEditor({ config, voucher, lists, prefill, onRefreshLists }) {
  const navigate = useNavigate();
  const isEdit = Boolean(voucher);

  const [initialForm] = useState(() => getInitialForm(config, lists, voucher, prefill));
  const [form, setForm] = useState(initialForm);
  const [invalidDate, setInvalidDate] = useState(false);
  const [errors, setErrors] = useState({});
  const [topError, setTopError] = useState("");
  const [statusBlocked, setStatusBlocked] = useState(false); // INVALID_STATUS: link to the details
  const [saving, setSaving] = useState(false);

  const dirty = isFormDirty(form, initialForm) || invalidDate;
  const guard = useUnsavedChanges(dirty);
  const detailsLink = isEdit ? `${config.basePath}/${voucher.id}` : null;

  // Every change goes through here: the changed fields lose their errors, and a cash box equal to the chosen
  // ACCOUNT party clears that account (the server refuses the same account on both sides).
  function change(changes) {
    const next = { ...form, ...changes };
    const cleared = { ...errors };
    for (const key of Object.keys(changes)) delete cleared[key];
    if (next.accountId && next.accountId === next.cashAccountId) {
      next.accountId = "";
      delete cleared.accountId;
    }
    setForm(next);
    setErrors(cleared);
  }

  function changeDate(voucherDate, { invalid }) {
    change({ voucherDate });
    setInvalidDate(invalid);
  }

  // The cash box follows the branch until the user picked one by hand.
  function changeBranch(branchId) {
    const changes = { branchId };
    if (!form.cashPicked) {
      const branch = lists.branches.find((item) => item.id === branchId);
      changes.cashAccountId = branchCashAccountId(branch, lists.cashAccounts);
    }
    change(changes);
  }

  function changeCash(cashAccountId) {
    change({ cashAccountId, cashPicked: true });
  }

  // Another party type = another party: clear all three ids (and their errors).
  function changePartyType(partyType) {
    if (partyType === form.partyType) return;
    change({ partyType, customerId: "", supplierId: "", accountId: "" });
  }

  function handleSaveError(err) {
    const message = getVoucherErrorMessage(err);
    const { code, field } = err.response?.data || {};
    setTopError(message);
    if (code === "INVALID_STATUS") {
      setStatusBlocked(true);
      return;
    }
    const nextErrors = FORM_FIELDS.includes(field) ? { ...errors, [field]: message } : errors;
    setErrors(nextErrors);
    // A deleted branch / cash box / party: clear it and reload the lists (it leaves the dropdown).
    if (code === "DOES_NOT_EXIST" && CLEAR_ON_MISSING[field]) {
      setForm({ ...form, ...CLEAR_ON_MISSING[field] });
      onRefreshLists();
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setTopError("");
    setStatusBlocked(false);

    const result = validateForm(form, invalidDate);
    setErrors(result.errors);
    if (!result.ok) {
      setTopError(CHECK_FIELDS);
      return;
    }

    setSaving(true);
    try {
      const saved = isEdit ? await updateVoucher(config, voucher.id, form) : await createVoucher(config, form);
      const successMessage = isEdit
        ? `تم حفظ تعديلات ${config.singular} ${saved.code}`
        : `تم حفظ ${config.singular} ${saved.code} كمسودة — راجعه ثم رحّله`;
      // Saved: leave without the unsaved-changes question.
      guard.allowNavigation();
      navigate(`${config.basePath}/${saved.id}`, { state: { successMessage } });
    } catch (err) {
      handleSaveError(err);
      setSaving(false);
    }
  }

  return (
    <form id={FORM_ID} onSubmit={handleSubmit} noValidate>
      <SaveErrorAlert message={topError} detailsLink={statusBlocked ? detailsLink : null} />

      <VoucherFields
        config={config}
        form={form}
        errors={errors}
        lists={lists}
        voucher={voucher}
        disabled={saving}
        onChange={change}
        onDateChange={changeDate}
        onBranchChange={changeBranch}
        onCashChange={changeCash}
        onPartyTypeChange={changePartyType}
      />

      <FormSaveBar saving={saving} onCancel={() => navigate(detailsLink ?? config.basePath)} />

      <UnsavedChangesDialog guard={guard} />
    </form>
  );
}

export default VoucherEditor;
