// The header of the sales return form (card "بيانات المرتجع"). Only the fields: the state, validation and saving live
// in ReturnEditor.
// - NEW without ?invoice: العميل (optional: only narrows the invoice picker) + فاتورة البيع* (the newest 100 POSTED
//   invoices). ?invoice=<id> or edit: the fixed invoice (a link) + its customer, read only.
// - Then a read-only box with what comes from the invoice (branch, warehouse, date, currency, discount, tax).
// - Week 8 (FRONTEND_WEEK8_READ_FIRST 0.8): «حالة البضاعة» سليم / تالف (RadioCards, default سليم) for the whole
//   return; تالف → an amber hint: the goods go into the branch's damaged-goods warehouse (the server picks it).
// - تاريخ المرتجع* · سبب الإرجاع (quick chips fill it) · ملاحظات.
import { InfoItem } from "../../../components/documents/InfoGrid";
import SectionCard from "../../../components/documents/SectionCard";
import Alert from "../../../components/ui/Alert";
import DateInput from "../../../components/ui/DateInput";
import Input from "../../../components/ui/Input";
import PageLink from "../../../components/ui/PageLink";
import RadioCards from "../../../components/ui/RadioCards";
import SearchSelect from "../../../components/ui/SearchSelect";
import Textarea from "../../../components/ui/Textarea";
import { formatDay, formatMoney, formatNumber } from "../../../utils/format";
import { headerRateText } from "../../../utils/taxRates";
import { toPartyOptions } from "../../../utils/documents";
import { RETURN_CONDITIONS } from "../../../utils/labels";
import { CONDITION_HINTS, DAMAGED_HINT, NOTES_MAX, REASON_CHIPS, REASON_MAX } from "../returnForm";

const CONDITION_OPTIONS = RETURN_CONDITIONS.map((item) => ({ ...item, hint: CONDITION_HINTS[item.value] }));

// «حالة البضاعة» (the whole return) + the amber hint for تالف.
function ConditionField({ value, onChange, error, disabled }) {
  return (
    <div className="sm:col-span-2 lg:col-span-3">
      <RadioCards
        legend="حالة البضاعة"
        name="condition"
        options={CONDITION_OPTIONS}
        value={value}
        onChange={onChange}
        error={error}
        disabled={disabled}
        className="max-w-2xl"
      />
      {value === "DAMAGED" && (
        <Alert type="warning" className="mt-3">
          {DAMAGED_HINT}
        </Alert>
      )}
    </div>
  );
}

// A read-only header value (not in a <dl>): the fixed invoice.
function ReadOnlyField({ label, children }) {
  return (
    <div>
      <span className="block text-sm font-medium text-slate-700">{label}</span>
      <p className="mt-1 text-sm text-slate-900">{children}</p>
    </div>
  );
}

// سبب الإرجاع: free text (max 250) + quick picks that fill it.
function ReasonField({ value, onChange, error, disabled }) {
  return (
    <div className="sm:col-span-2">
      <Input
        label="سبب الإرجاع"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        maxLength={REASON_MAX}
        placeholder="مثل: تالف"
        error={error}
        disabled={disabled}
      />
      <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="أسباب شائعة">
        {REASON_CHIPS.map((chip) => {
          const selected = value === chip;
          return (
            <button
              key={chip}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange(chip)}
              disabled={disabled}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary/40 ${
                selected
                  ? "border-primary bg-primary-soft text-primary"
                  : "border-slate-300 bg-white text-slate-600 hover:bg-slate-100"
              }`}
            >
              {chip}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// What the return takes from its invoice (read only).
function InvoiceBox({ invoice }) {
  const percent = Number(invoice.discountPercent);
  const discount =
    percent > 0 ? `${formatNumber(invoice.discountPercent)}%` : Number(invoice.discountValue) > 0 ? null : "0%";
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 sm:col-span-2 lg:col-span-3">
      <p className="mb-2 text-xs font-medium text-slate-500">من الفاتورة</p>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <InfoItem label="الفرع">{invoice.branch?.name ?? "-"}</InfoItem>
        <InfoItem label="المخزن">{invoice.warehouse?.name ?? "-"}</InfoItem>
        <InfoItem label="تاريخ الفاتورة">{formatDay(invoice.invoiceDate)}</InfoItem>
        <InfoItem label="العملة">{invoice.currency ? `${invoice.currency.name} (${invoice.currency.code})` : "-"}</InfoItem>
        <InfoItem label="الخصم">
          {discount ?? (
            <>
              مبلغ <span dir="ltr">{formatMoney(invoice.discountValue)}</span>
            </>
          )}
        </InfoItem>
        {/* Week 9: the invoice's one rate, or «متعددة» (its lines differ: each row shows its own rate). */}
        <InfoItem label="الضريبة">{headerRateText(invoice.taxPercent)}</InfoItem>
      </dl>
    </div>
  );
}

function ReturnHeaderFields({
  form,
  errors,
  customers,
  ret,
  invoiceLocked,
  invoice,
  pickerInvoices,
  pickerLoading,
  disabled,
  onChange,
  onDateChange,
  onFilterCustomerChange,
  onInvoiceChange,
}) {
  function renderInvoicePicker() {
    if (invoiceLocked) {
      const code = invoice?.code ?? ret?.salesInvoice?.code;
      const customerName = invoice?.customer?.name ?? ret?.customer?.name;
      return (
        <>
          <div>
            <ReadOnlyField label="فاتورة البيع">
              {code ? (
                <PageLink to={`/sales-invoices/${form.salesInvoiceId}`} dir="ltr" className="font-medium text-primary hover:underline">
                  {code}
                </PageLink>
              ) : (
                "—"
              )}
            </ReadOnlyField>
            {ret && (
              <p className="mt-0.5 text-xs text-slate-500">
                الفاتورة ثابتة بعد الإنشاء: لتغييرها احذف المسودة وأنشئ مرتجعًا جديدًا
              </p>
            )}
          </div>
          <ReadOnlyField label="العميل">{customerName ?? "—"}</ReadOnlyField>
        </>
      );
    }
    const invoiceOptions = pickerInvoices.map((item) => ({
      value: item.id,
      label: item.code,
      sub: `${item.customer?.name ?? ""} · ${formatDay(item.invoiceDate)} · الصافي ${formatMoney(item.netTotal)} ${
        item.currency?.code ?? ""
      }`,
      keywords: item.customer?.name ?? "",
    }));
    return (
      <>
        <SearchSelect
          label="العميل"
          value={form.filterCustomerId}
          onChange={onFilterCustomerChange}
          options={toPartyOptions(customers)}
          emptyLabel="كل العملاء"
          placeholder="كل العملاء"
          disabled={disabled}
        />
        <div className="sm:col-span-1 lg:col-span-2">
          <SearchSelect
            label="فاتورة البيع"
            required
            value={form.salesInvoiceId}
            onChange={onInvoiceChange}
            options={invoiceOptions}
            placeholder={pickerLoading ? "جارٍ التحميل..." : "ابحث برقم الفاتورة أو العميل"}
            missingLabel={invoice?.code ?? "فاتورة"}
            error={errors.salesInvoiceId}
            disabled={disabled}
          />
          <p className="mt-1 text-xs text-slate-500">تظهر أحدث 100 فاتورة مُرحّلة؛ اختر العميل لتضييق القائمة</p>
        </div>
      </>
    );
  }

  return (
    <SectionCard title="بيانات المرتجع">
      <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {renderInvoicePicker()}
        {invoice && <InvoiceBox invoice={invoice} />}
        <ConditionField
          value={form.condition}
          onChange={(condition) => onChange({ condition })}
          error={errors.condition}
          disabled={disabled}
        />
        <DateInput
          label="تاريخ المرتجع"
          required
          value={form.returnDate}
          onChange={(value, flags) => onDateChange("returnDate", value, flags)}
          error={errors.returnDate}
          disabled={disabled}
        />
        <ReasonField
          value={form.reason}
          onChange={(reason) => onChange({ reason })}
          error={errors.reason}
          disabled={disabled}
        />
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

export default ReturnHeaderFields;
