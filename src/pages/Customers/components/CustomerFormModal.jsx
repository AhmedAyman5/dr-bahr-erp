// Add + edit form for a customer, in one modal.
// Usage (render it only while open, so the form starts fresh every time):
//   {formOpen && <CustomerFormModal customer={customerToEdit} onClose={closeForm} onSaved={handleSaved} />}
//   customer = null → add mode, customer = object → edit mode.
//   Week 5: the optional ETA fields in a CollapsibleSection (utils/eta.js), open when one has a value.
import { useState } from "react";
import Alert from "../../../components/ui/Alert";
import BalancePreview from "../../../components/ui/BalancePreview";
import Button from "../../../components/ui/Button";
import CollapsibleSection from "../../../components/ui/CollapsibleSection";
import Input from "../../../components/ui/Input";
import Modal from "../../../components/ui/Modal";
import Select from "../../../components/ui/Select";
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
  validateNationalId,
} from "../../../utils/eta";
import { CUSTOMER_TYPES } from "../../../utils/labels";
import { validateMoney } from "../../../utils/money";
import { createCustomer, updateCustomer } from "../customersApi";

const FORM_ID = "customer-form";
const ETA_KEYS = ["customerType", "nationalId", ...ETA_ADDRESS_KEYS];
// Week 4: PATCH with a different openingBalance after posted documents / vouchers → 400, field openingBalance.
const OPENING_BALANCE_LOCKED = "لا يمكن تعديل الرصيد الافتتاحي بعد ترحيل مستندات أو سندات لهذا العميل";

// Starting values: the current data in edit mode, empty (money = 0) in add mode.
// Money is kept as text while typing ("1500.5"); customersApi turns it into a number.
function getInitialForm(customer) {
  return {
    name: customer?.name ?? "",
    phone: customer?.phone ?? "",
    taxNumber: customer?.taxNumber ?? "",
    commercialRecord: customer?.commercialRecord ?? "",
    address: customer?.address ?? "",
    creditLimit: String(customer?.creditLimit ?? "0"),
    openingBalance: String(customer?.openingBalance ?? "0"),
    ...etaInitialValues(customer, ETA_KEYS),
  };
}

function CustomerFormModal({ customer, onClose, onSaved }) {
  const isEdit = Boolean(customer);
  const initialForm = getInitialForm(customer);

  const [form, setForm] = useState(initialForm);
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const isDirty = Object.keys(initialForm).some((key) => form[key] !== initialForm[key]);

  function handleChange(event) {
    const { name, value } = event.target;
    setForm({ ...form, [name]: value });
    setFieldErrors({ ...fieldErrors, [name]: "" });
  }

  function validate() {
    const errors = {};
    if (!form.name.trim()) errors.name = "الاسم مطلوب";

    // Same ranges as the backend: credit limit ≥ 0, opening balance may be negative.
    const creditLimitError = validateMoney(form.creditLimit, { min: 0 });
    if (creditLimitError) errors.creditLimit = creditLimitError;
    const openingBalanceError = validateMoney(form.openingBalance);
    if (openingBalanceError) errors.openingBalance = openingBalanceError;
    const nationalIdError = validateNationalId(form.nationalId);
    if (nationalIdError) errors.nationalId = nationalIdError;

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
        await updateCustomer(customer.id, form);
      } else {
        await createCustomer(form);
      }
      onSaved(isEdit ? "تم تعديل العميل بنجاح" : "تمت إضافة العميل بنجاح");
    } catch (err) {
      // Keep the typed data so the user can fix it and try again.
      const { code, field } = err.response?.data || {};
      const etaError = getEtaFieldError(err);
      if (etaError) {
        setFieldErrors({ ...fieldErrors, [etaError.field]: etaError.message });
      } else if (code === "BAD_REQUEST" && field === "openingBalance") {
        // Week 4: a different opening balance is refused once the customer has posted documents or vouchers.
        setFieldErrors({ ...fieldErrors, openingBalance: OPENING_BALANCE_LOCKED });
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
      title={isEdit ? "تعديل العميل" : "إضافة عميل"}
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
        {isEdit && <Input label="الكود" value={customer.code} readOnly className="sm:col-span-2" />}
        <Input
          label="الاسم"
          name="name"
          value={form.name}
          onChange={handleChange}
          error={fieldErrors.name}
          required
          autoFocus
        />
        <Input label="الهاتف" name="phone" type="tel" dir="ltr" value={form.phone} onChange={handleChange} />
        <Input label="الرقم الضريبي" name="taxNumber" dir="ltr" value={form.taxNumber} onChange={handleChange} />
        <Input
          label="السجل التجاري"
          name="commercialRecord"
          dir="ltr"
          value={form.commercialRecord}
          onChange={handleChange}
        />
        <Input
          label="العنوان"
          name="address"
          value={form.address}
          onChange={handleChange}
          className="sm:col-span-2"
        />
        <Input
          label="الحد الائتماني"
          name="creditLimit"
          inputMode="decimal"
          dir="ltr"
          value={form.creditLimit}
          onChange={handleChange}
          error={fieldErrors.creditLimit}
        />
        <div>
          <Input
            label="الرصيد الافتتاحي"
            name="openingBalance"
            inputMode="decimal"
            dir="ltr"
            value={form.openingBalance}
            onChange={handleChange}
            error={fieldErrors.openingBalance}
          />
          {/* Hint + live preview: "سيتم تسجيله: 250.50 دائن — للعميل علينا" */}
          <BalancePreview value={form.openingBalance} party="customer" />
        </div>
        <CollapsibleSection
          title={ETA_SECTION_TITLE}
          note={ETA_SECTION_NOTE}
          defaultOpen={hasAnyValue(initialForm, ETA_KEYS)}
          forceOpen={ETA_KEYS.some((key) => fieldErrors[key])}
          className="sm:col-span-2"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              label="نوع العميل"
              name="customerType"
              value={form.customerType}
              onChange={handleChange}
              options={CUSTOMER_TYPES}
              placeholder="-"
              error={fieldErrors.customerType}
            />
            <Input
              label="الرقم القومي"
              name="nationalId"
              inputMode="numeric"
              dir="ltr"
              maxLength={14}
              value={form.nationalId}
              onChange={handleChange}
              error={fieldErrors.nationalId}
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

export default CustomerFormModal;
