// "تحويل لفاتورة": an ACCEPTED quotation (purchase or sales) becomes a DRAFT invoice (same party, branch, lines,
// discount and tax, in the default currency). The stock does not change until that invoice is posted.
// Docs: ../backend/doc/week2/purchase-quotations.txt (7) · ../backend/doc/week3/sales-quotations.txt (7).
// Presentational like every components/documents piece: it never imports an API file, the page passes its own.
//
// Usage (PurchaseQuotationDetails / SalesQuotationDetails):
//   {convertOpen && (
//     <ConvertToInvoiceModal
//       quotation={quotation}
//       title={title}   // | "تحويل العرض إلى فاتورة بيع"
//       intro="سيتم إنشاء فاتورة شراء «مسودة» ..."
//       convert={(form, needsWarehouse) => convertPurchaseQuotation(quotation.id, form, needsWarehouse)}
//                                              // → Promise<{ quotation (CONVERTED), invoice (DRAFT) }>
//       loadInventories={getInventories}       // → Promise<all warehouses> (used only when the quotation has none)
//       onClose={...}
//       onConverted={(result) => ...}          // { quotation, invoice }
//       onStatusConflict={(message) => ...} /> // 409: no longer ACCEPTED → the page closes it and refreshes
//   )}
//
// The body (built by the page's API function): paymentType + invoiceDate, and warehouseId ONLY when the quotation
// has no warehouse (then required). The payment type has NO default.
import { useState } from "react";
import Alert from "../ui/Alert";
import Button from "../ui/Button";
import DateInput from "../ui/DateInput";
import ErrorState from "../ui/ErrorState";
import Input from "../ui/Input";
import LoadingState from "../ui/LoadingState";
import Modal from "../ui/Modal";
import PageLink from "../ui/PageLink";
import RadioCards from "../ui/RadioCards";
import Select from "../ui/Select";
import useLoadData from "../../hooks/useLoadData";
import { todayDay } from "../../utils/dates";
import { getErrorMessage } from "../../utils/errors";
import { PAYMENT_TYPES } from "../../utils/labels";
import { withoutDamaged } from "../../utils/warehouses";

const FORM_ID = "convert-quotation-form";
const PAYMENT_HINTS = {
  CASH: "يُسجَّل المدفوع = صافي الفاتورة",
  CREDIT: "المدفوع 0، ويمكن تعديله في الفاتورة قبل الترحيل",
};
const PAYMENT_OPTIONS = PAYMENT_TYPES.map((type) => ({ ...type, hint: PAYMENT_HINTS[type.value] }));

function ConvertToInvoiceModal({ quotation, title, intro, convert, loadInventories, onClose, onConverted, onStatusConflict }) {
  const needsWarehouse = !quotation.warehouseId;
  // The branch's warehouses are needed only when the quotation has none.
  const { data, loading, error, reload, refresh } = useLoadData(async () => (needsWarehouse ? loadInventories() : []));
  // Week 8: an invoice refuses the damaged-goods warehouse (utils/warehouses): never one of the options.
  const warehouses = withoutDamaged(data ?? []).filter((inventory) => inventory.branchId === quotation.branchId);

  const [initialDate] = useState(todayDay);
  const [form, setForm] = useState({ paymentType: "", invoiceDate: initialDate, warehouseId: "" });
  const [dateInvalid, setDateInvalid] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const dirty =
    form.paymentType !== "" || form.invoiceDate !== initialDate || form.warehouseId !== "" || dateInvalid;

  function change(changes) {
    setForm({ ...form, ...changes });
    const cleared = { ...fieldErrors };
    for (const key of Object.keys(changes)) delete cleared[key];
    setFieldErrors(cleared);
  }

  function validate() {
    const errors = {};
    if (!form.paymentType) errors.paymentType = "اختر طريقة الدفع";
    if (dateInvalid) errors.invoiceDate = "تاريخ غير صحيح";
    else if (!form.invoiceDate) errors.invoiceDate = "تاريخ الفاتورة مطلوب";
    if (needsWarehouse && !form.warehouseId) errors.warehouseId = "اختر المخزن";
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError("");
    if (!validate()) return;

    setSaving(true);
    try {
      const result = await convert(form, needsWarehouse);
      onConverted(result);
    } catch (err) {
      setSaving(false);
      const { code, field } = err.response?.data || {};
      if (code === "INVALID_STATUS") {
        onStatusConflict(getErrorMessage(err));
        return;
      }
      if (code === "VALIDATION_FAILED" && field === "warehouseId") {
        setFormError("اختر المخزن (العرض بدون مخزن)");
        return;
      }
      setFormError(getErrorMessage(err));
      // The chosen warehouse was deleted meanwhile: clear it and reload the list.
      if (code === "DOES_NOT_EXIST" && field === "warehouseId" && needsWarehouse) {
        setForm({ ...form, warehouseId: "" });
        refresh();
      }
    }
  }

  function renderWarehouse() {
    if (!needsWarehouse) {
      return <Input label="المخزن" value={quotation.warehouse?.name ?? ""} readOnly />;
    }
    if (loading) return <LoadingState message="جارٍ تحميل المخازن..." />;
    if (error) return <ErrorState message={error} onRetry={reload} />;
    if (warehouses.length === 0) {
      return (
        <Alert type="warning">
          لا توجد مخازن في فرع هذا العرض. أضف مخزنًا أولًا.{" "}
          <PageLink to="/inventories" className="font-medium text-primary underline hover:text-primary-hover" fallback={null}>
            صفحة المخازن
          </PageLink>
        </Alert>
      );
    }
    return (
      <Select
        label="المخزن"
        required
        value={form.warehouseId}
        onChange={(event) => change({ warehouseId: event.target.value })}
        options={warehouses.map((warehouse) => ({ value: warehouse.id, label: warehouse.name }))}
        placeholder="اختر المخزن"
        error={fieldErrors.warehouseId}
        readOnly={saving}
      />
    );
  }

  return (
    <Modal
      open
      title={title}
      onClose={onClose}
      dirty={dirty}
      cancelLabel="إلغاء"
      closeDisabled={saving}
      footer={
        <Button type="submit" form={FORM_ID} loading={saving}>
          تحويل لفاتورة
        </Button>
      }
    >
      <form id={FORM_ID} onSubmit={handleSubmit} noValidate className="space-y-4">
        <p className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600">{intro}</p>
        {formError && <Alert type="error">{formError}</Alert>}

        <RadioCards
          legend="طريقة الدفع"
          name="paymentType"
          required
          options={PAYMENT_OPTIONS}
          value={form.paymentType}
          onChange={(paymentType) => change({ paymentType })}
          error={fieldErrors.paymentType}
          disabled={saving}
        />

        <DateInput
          label="تاريخ الفاتورة"
          required
          value={form.invoiceDate}
          onChange={(value, { invalid }) => {
            change({ invoiceDate: value });
            setDateInvalid(invalid);
          }}
          error={fieldErrors.invoiceDate}
          disabled={saving}
        />

        {renderWarehouse()}
      </form>
    </Modal>
  );
}

export default ConvertToInvoiceModal;
