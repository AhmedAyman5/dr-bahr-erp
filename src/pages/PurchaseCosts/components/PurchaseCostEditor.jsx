// The purchase cost form (new + edit DRAFT) as a full page: CostHeaderFields + CostLinesEditor + «التوزيع على
// الأصناف» + the sticky save bar. Rendered by PurchaseCostForm once its lists are loaded. A save always makes / keeps
// a DRAFT (ترحيل is on the details page).
// - The chosen invoice is loaded (GET /purchase-invoices/:id, purchase-invoices.view): its date (the cost date can't
//   be before it), its supplier / warehouse, its stock lines → the live allocation PREVIEW (costAllocation.js).
//   Editing a saved draft: while the invoice, the method and the total are the saved ones, the SERVER's allocations
//   are shown; a change shows the preview again (the server allocates on save: its numbers are the truth).
// - The invoice can't be used (deleted, not POSTED, no stock line) → an amber note + حفظ blocked with the reason.
// - Server errors (CLAUDE.md order): INVALID_STATUS → the top alert + "عرض التفاصيل" · a line → that row (the N-th
//   SENT row) · "lines" → under the lines · a header field → under it · DOES_NOT_EXIST clears it + reloads the lists.
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import FormSaveBar from "../../../components/documents/FormSaveBar";
import SaveErrorAlert from "../../../components/documents/SaveErrorAlert";
import SectionCard from "../../../components/documents/SectionCard";
import Alert from "../../../components/ui/Alert";
import UnsavedChangesDialog from "../../../components/ui/UnsavedChangesDialog";
import useLoadData from "../../../hooks/useLoadData";
import useSessionUser from "../../../hooks/useSessionUser";
import useUnsavedChanges from "../../../hooks/useUnsavedChanges";
import { isNotFoundError } from "../../../utils/errors";
import { canViewCost, hasPermission } from "../../../utils/permissions";
import { centsText, linesTotalCents, previewAllocation, toUnits } from "../costAllocation";
import {
  CLEAR_ON_MISSING,
  HEADER_FIELDS,
  getCostSaveErrorMessage,
  getInitialForm,
  isFormDirty,
  parseLineError,
  sentLineIndex,
  validateForm,
} from "../costForm";
import { createPurchaseCost, getPostedInvoices, getPurchaseInvoice, updatePurchaseCost } from "../purchaseCostsApi";
import AllocationTable from "./AllocationTable";
import CostHeaderFields from "./CostHeaderFields";
import CostLinesEditor from "./CostLinesEditor";

const FORM_ID = "purchase-cost-form";
const CHECK_FIELDS = "راجع الحقول المحددة باللون الأحمر";
const NO_VALUE_TEXT = "أصناف الفاتورة من غير قيمة: وزّع بالكمية";

// The chosen invoice, { missing: true } (deleted / unknown id), or null (none chosen / can't read invoices).
async function loadInvoice(invoiceId, canRead) {
  if (!invoiceId || !canRead) return null;
  try {
    return await getPurchaseInvoice(invoiceId);
  } catch (err) {
    if (isNotFoundError(err)) return { missing: true };
    throw err;
  }
}

// Why the chosen invoice can't carry a purchase cost ("" = it can).
function invoiceBlock(invoice, status) {
  if (!invoice) return "";
  if (invoice.missing) return "فاتورة الشراء دي اتمسحت: اختار فاتورة تانية";
  if (invoice.status !== "POSTED") return "فاتورة الشراء دي مش مُرحّلة: مصاريف الشراء بتتسجل على فاتورة مُرحّلة بس";
  if (status === "noStock") return "الفاتورة مافيهاش أصناف مخزنية: مينفعش عليها مصاريف شراء";
  return "";
}

function PurchaseCostEditor({ cost, lists, lockedInvoiceId, onRefreshLists }) {
  const navigate = useNavigate();
  const user = useSessionUser();
  const showCost = canViewCost(user);
  const canReadInvoices = hasPermission(user, "purchase-invoices.view");
  const isEdit = Boolean(cost);
  const locked = Boolean(lockedInvoiceId);

  const [initialForm] = useState(() => getInitialForm(cost, lockedInvoiceId));
  const [form, setForm] = useState(initialForm);
  const [invalidDate, setInvalidDate] = useState(false);
  const [errors, setErrors] = useState({});
  const [highlightIndex, setHighlightIndex] = useState(null);
  const [topError, setTopError] = useState("");
  const [statusBlocked, setStatusBlocked] = useState(false);
  const [saving, setSaving] = useState(false);

  const invoiceLoad = useLoadData(() => loadInvoice(form.purchaseInvoiceId, canReadInvoices), [
    form.purchaseInvoiceId,
    canReadInvoices,
  ]);
  const loadedInvoice = invoiceLoad.loading ? null : invoiceLoad.data;
  const invoice = loadedInvoice && !loadedInvoice.missing ? loadedInvoice : null;
  const pickerOn = canReadInvoices && !locked;
  const pickerLoad = useLoadData(() => (pickerOn ? getPostedInvoices() : []), [pickerOn]);
  const picker = pickerOn
    ? { invoices: pickerLoad.data ?? [], loading: pickerLoad.loading, error: pickerLoad.error }
    : null;

  const totalCents = linesTotalCents(form.lines);
  const preview = invoice ? previewAllocation(invoice, totalCents, form.allocationMethod) : null;
  // The saved allocations while nothing that decides them changed (edit only).
  const savedStillValid =
    isEdit &&
    form.purchaseInvoiceId === cost.purchaseInvoiceId &&
    form.allocationMethod === cost.allocationMethod &&
    totalCents === toUnits(cost.totalAmount, 2);
  const blockText = invoiceBlock(loadedInvoice, preview?.status);

  const dirty = isFormDirty(form, initialForm) || invalidDate;
  const guard = useUnsavedChanges(dirty);
  const detailsLink = isEdit ? `/purchase-costs/${cost.id}` : null;
  const cancelLink = detailsLink ?? (locked ? `/purchase-invoices/${lockedInvoiceId}` : "/purchase-costs");

  function change(changes) {
    const cleared = { ...errors };
    for (const key of Object.keys(changes)) delete cleared[key];
    setForm({ ...form, ...changes });
    setErrors(cleared);
  }

  function changeLines(lines) {
    const rest = { ...errors };
    delete rest.lines;
    delete rest.linesAll;
    setForm({ ...form, lines });
    setErrors(rest);
    setHighlightIndex(null);
  }

  function changeDate(value, flags) {
    change({ costDate: value });
    setInvalidDate(flags.invalid);
  }

  function handleSaveError(err) {
    const message = getCostSaveErrorMessage(err);
    const { code, field } = err.response?.data || {};
    setTopError(message);
    if (code === "INVALID_STATUS") {
      setStatusBlocked(true);
      return;
    }
    const line = parseLineError(field);
    if (line) {
      const row = sentLineIndex(form.lines, line.sentIndex);
      if (row !== null) {
        setErrors({ ...errors, lines: { ...(errors.lines ?? {}), [row]: { [line.field]: message } } });
        setHighlightIndex(row);
      }
      return;
    }
    if (field === "lines") setErrors({ ...errors, linesAll: message });
    if (HEADER_FIELDS.includes(field)) setErrors({ ...errors, [field]: message });
    if (code === "DOES_NOT_EXIST" && CLEAR_ON_MISSING[field]) {
      setForm({ ...form, ...CLEAR_ON_MISSING[field] });
      onRefreshLists();
      if (field === "purchaseInvoiceId" && pickerOn) pickerLoad.refresh();
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setTopError("");
    setStatusBlocked(false);
    setHighlightIndex(null);
    const result = validateForm(form, invalidDate, invoice);
    setErrors(result.errors);
    if (!result.ok) {
      setTopError(CHECK_FIELDS);
      return;
    }
    setSaving(true);
    try {
      const saved = isEdit ? await updatePurchaseCost(cost.id, form) : await createPurchaseCost(form);
      const successMessage = isEdit
        ? `تم حفظ تعديلات ${saved.code}`
        : `تم حفظ ${saved.code} كمسودة — راجع التوزيع ثم رحّله`;
      guard.allowNavigation();
      navigate(`/purchase-costs/${saved.id}`, { state: { successMessage } });
    } catch (err) {
      handleSaveError(err);
      setSaving(false);
    }
  }

  function renderAllocation() {
    if (!form.purchaseInvoiceId) return <p className="text-sm text-slate-500">اختار فاتورة الشراء عشان يظهر التوزيع</p>;
    if (savedStillValid) {
      return (
        <>
          <p className="mb-2 text-xs text-slate-500">التوزيع المحفوظ مع المستند</p>
          <AllocationTable rows={cost.allocations ?? []} showCost={showCost} totalAmount={cost.totalAmount} />
        </>
      );
    }
    if (!canReadInvoices) return <p className="text-sm text-slate-500">التوزيع بيظهر بعد الحفظ</p>;
    if (invoiceLoad.loading) return <p className="text-sm text-slate-500">جارٍ تحميل أصناف الفاتورة...</p>;
    if (invoiceLoad.error) return <Alert type="error">{invoiceLoad.error}</Alert>;
    if (!preview || preview.status === "noStock") return null;
    return (
      <>
        {preview.status === "noValue" && form.allocationMethod === "VALUE" && (
          <Alert type="warning" className="mb-3">
            {NO_VALUE_TEXT}
          </Alert>
        )}
        <p className="mb-2 text-xs text-slate-500">معاينة: الأرقام النهائية بتتحسب وتتحفظ مع المستند لما تضغط حفظ</p>
        <AllocationTable
          rows={preview.rows}
          showCost={showCost}
          totalAmount={preview.status === "ok" ? centsText(totalCents) : undefined}
        />
      </>
    );
  }

  return (
    <form id={FORM_ID} onSubmit={handleSubmit} noValidate>
      <SaveErrorAlert message={topError} detailsLink={statusBlocked ? detailsLink : null} />
      {blockText && (
        <Alert type="warning" className="mb-4">
          {blockText}
        </Alert>
      )}

      <CostHeaderFields
        form={form}
        errors={errors}
        lists={lists}
        cost={cost}
        invoice={invoice}
        picker={picker}
        locked={locked}
        disabled={saving}
        onChange={change}
        onInvoiceChange={(purchaseInvoiceId) => change({ purchaseInvoiceId })}
        onDateChange={changeDate}
      />

      <SectionCard title="البنود">
        <CostLinesEditor
          lines={form.lines}
          errors={errors.lines}
          listError={errors.linesAll}
          highlightIndex={highlightIndex}
          totalCents={totalCents}
          disabled={saving}
          onChange={changeLines}
        />
      </SectionCard>

      <SectionCard title="التوزيع على الأصناف">{renderAllocation()}</SectionCard>

      <FormSaveBar saving={saving} onCancel={() => navigate(cancelLink)} blockedTitle={blockText || undefined} />

      <UnsavedChangesDialog guard={guard} />
    </form>
  );
}

export default PurchaseCostEditor;
