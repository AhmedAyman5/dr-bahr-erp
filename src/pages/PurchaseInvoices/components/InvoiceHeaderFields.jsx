// The header fields of the invoice form (card "بيانات الفاتورة"). Only the fields: the state, validation and
// saving live in InvoiceEditor.
// - طريقة الدفع: two radio cards (no default: the user must choose). تاريخ الاستحقاق only for آجل.
// - المخزن: the chosen branch's warehouses (a branch change clears it; a branch with ONE warehouse picks it).
// - العملة: the default one is marked "(الأساسية)"; another currency needs سعر الصرف ("1 دولار = [ ] جنيه").
// - رقم فاتورة المورد: an amber warning when the same supplier already has an invoice with this number.
// A saved supplier / branch / warehouse that is no longer active (deleted) stays visible as "<name> (محذوف)"
// in gray (names from the invoice); saving then explains it (DOES_NOT_EXIST).
import { useId } from "react";
import { AlertTriangle } from "lucide-react";
import BranchWarehouseFields from "../../../components/documents/BranchWarehouseFields";
import SectionCard from "../../../components/documents/SectionCard";
import DateInput from "../../../components/ui/DateInput";
import Input from "../../../components/ui/Input";
import PageLink from "../../../components/ui/PageLink";
import RadioCards from "../../../components/ui/RadioCards";
import SearchSelect from "../../../components/ui/SearchSelect";
import Select from "../../../components/ui/Select";
import Textarea from "../../../components/ui/Textarea";
import { PAYMENT_TYPES } from "../../../utils/labels";
import { getDefaultCurrency, toPartyOptions, withMissing } from "../../../utils/documents";
import { NOTES_MAX } from "../invoiceForm";

const PAYMENT_HINTS = {
  CASH: "المدفوع = صافي الفاتورة",
  CREDIT: "يُدفع جزء أو لا شيء الآن، والباقي لاحقًا",
};
const PAYMENT_OPTIONS = PAYMENT_TYPES.map((type) => ({ ...type, hint: PAYMENT_HINTS[type.value] }));

function currencyLabel(currency) {
  const label = `${currency.name} — ${currency.code}`;
  return currency.isDefault ? `${label} (الأساسية)` : label;
}

// The amber "this bill number is already used" line under رقم فاتورة المورد (a warning only).
function DuplicateBillWarning({ invoice }) {
  return (
    <p role="status" className="mt-1 flex items-start gap-1 text-xs text-amber-700">
      <AlertTriangle size={14} className="mt-0.5 shrink-0" />
      <span>
        هذا الرقم مسجل بالفعل في الفاتورة <span dir="ltr">{invoice.code}</span> لنفس المورد
      </span>
    </p>
  );
}

// سعر الصرف: "1 دولار أمريكي = [ 50.5 ] جنيه مصري".
function ExchangeRateField({ currency, defaultCurrency, value, onChange, error, disabled }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-slate-700">
        سعر الصرف
        <span className="ms-1 text-red-600">*</span>
      </label>
      <div className="flex items-center gap-2 text-sm text-slate-700">
        <span className="whitespace-nowrap">1 {currency.name} =</span>
        <input
          id={id}
          inputMode="decimal"
          dir="ltr"
          autoComplete="off"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          disabled={disabled}
          aria-invalid={Boolean(error)}
          className={`w-28 rounded-lg border bg-white px-3 py-2 text-sm outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20 ${
            error ? "border-red-600" : "border-slate-300"
          }`}
        />
        <span>{defaultCurrency?.name ?? "العملة الأساسية"}</span>
      </div>
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}

function InvoiceHeaderFields({
  form,
  errors,
  lists,
  invoice,
  disabled,
  duplicate,
  onChange,
  onDateChange,
  onSupplierChange,
  onBranchChange,
  onCurrencyChange,
  onBillNumberBlur,
}) {
  const supplierOptions = toPartyOptions(lists.suppliers);
  const currencies = withMissing(
    lists.currencies.map((currency) => ({ value: currency.id, label: currencyLabel(currency) })),
    form.currencyId,
    invoice?.currency?.name,
  );
  const defaultCurrency = getDefaultCurrency(lists.currencies);
  const currency = lists.currencies.find((item) => item.id === form.currencyId) ?? invoice?.currency;
  const showRate = Boolean(form.currencyId) && form.currencyId !== defaultCurrency?.id;

  return (
    <SectionCard title="بيانات الفاتورة">
      <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <SearchSelect
          label="المورد"
          required
          value={form.supplierId}
          onChange={onSupplierChange}
          options={supplierOptions}
          placeholder="ابحث بالاسم أو الكود"
          missingLabel={`${invoice?.supplier?.name ?? "مورد"} (محذوف)`}
          error={errors.supplierId}
          disabled={disabled}
        />
        <div>
          <Input
            label="رقم فاتورة المورد"
            dir="ltr"
            autoComplete="off"
            value={form.supplierInvoiceNumber}
            onChange={(event) => onChange({ supplierInvoiceNumber: event.target.value })}
            onBlur={onBillNumberBlur}
            error={errors.supplierInvoiceNumber}
            disabled={disabled}
          />
          {duplicate && <DuplicateBillWarning invoice={duplicate} />}
        </div>
        <DateInput
          label="تاريخ الفاتورة"
          required
          value={form.invoiceDate}
          onChange={(value, flags) => onDateChange("invoiceDate", value, flags)}
          error={errors.invoiceDate}
          disabled={disabled}
        />

        {/* One full row: the cards take two columns, the due date (آجل only) the third — nothing jumps. */}
        <div className="grid grid-cols-1 items-start gap-4 sm:col-span-2 lg:col-span-3 lg:grid-cols-3">
          <RadioCards
            legend="طريقة الدفع"
            name="paymentType"
            required
            options={PAYMENT_OPTIONS}
            value={form.paymentType}
            onChange={(paymentType) => onChange({ paymentType })}
            error={errors.paymentType}
            disabled={disabled}
            className="lg:col-span-2"
          />
          {form.paymentType === "CREDIT" && (
            <DateInput
              label="تاريخ الاستحقاق"
              value={form.dueDate}
              onChange={(value, flags) => onDateChange("dueDate", value, flags)}
              error={errors.dueDate}
              disabled={disabled}
            />
          )}
        </div>

        <BranchWarehouseFields
          form={form}
          errors={errors}
          branches={lists.branches}
          inventories={lists.inventories}
          savedBranchName={invoice?.branch?.name}
          savedWarehouseName={invoice?.warehouse?.name}
          disabled={disabled}
          onBranchChange={onBranchChange}
          onWarehouseChange={(warehouseId) => onChange({ warehouseId })}
        />
        <div>
          <Select
            label="العملة"
            required
            value={form.currencyId}
            onChange={(event) => onCurrencyChange(event.target.value)}
            options={currencies.options}
            placeholder="اختر العملة"
            error={errors.currencyId}
            readOnly={disabled}
            selectClassName={currencies.missing ? "text-slate-400" : ""}
          />
          {lists.currencies.length === 0 && (
            <p className="mt-1 text-xs text-amber-700">
              لا توجد عملات.{" "}
              <PageLink to="/currencies" className="font-medium underline" fallback={null}>
                صفحة العملات
              </PageLink>
            </p>
          )}
        </div>
        {showRate && currency && (
          <ExchangeRateField
            currency={currency}
            defaultCurrency={defaultCurrency}
            value={form.exchangeRate}
            onChange={(exchangeRate) => onChange({ exchangeRate })}
            error={errors.exchangeRate}
            disabled={disabled}
          />
        )}
        <Textarea
          label="ملاحظات"
          className="sm:col-span-2 lg:col-span-3"
          rows={2}
          maxLength={NOTES_MAX}
          value={form.notes}
          onChange={(event) => onChange({ notes: event.target.value })}
          error={errors.notes}
          disabled={disabled}
        />
      </div>
    </SectionCard>
  );
}

export default InvoiceHeaderFields;
