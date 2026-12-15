// The header of the return form (card "بيانات المرتجع"). Only the fields: the state, validation and saving live in
// ReturnEditor.
// - نوع المرتجع: two radio cards on a NEW return ("من فاتورة شراء" = the default, recommended / "بدون فاتورة").
//   Fixed (read only) on edit and when the invoice came from the link (?invoice=<id>).
// - LINKED: المورد (optional: only narrows the invoice picker) + فاتورة الشراء* (the newest 100 POSTED invoices), or
//   the fixed invoice; then a read-only box with what comes from the invoice (branch, warehouse, date, currency,
//   discount, tax).
// - NOT LINKED: المورد* · الفرع* · المخزن* (the branch's only warehouse is chosen by itself).
// - Both: تاريخ المرتجع* · سبب الإرجاع (quick chips fill it) · ملاحظات.
// A saved supplier / branch / warehouse that is no longer active shows as "<name> (محذوف)" in gray.
import BranchWarehouseFields from "../../../components/documents/BranchWarehouseFields";
import { InfoItem } from "../../../components/documents/InfoGrid";
import SectionCard from "../../../components/documents/SectionCard";
import DateInput from "../../../components/ui/DateInput";
import Input from "../../../components/ui/Input";
import PageLink from "../../../components/ui/PageLink";
import RadioCards from "../../../components/ui/RadioCards";
import SearchSelect from "../../../components/ui/SearchSelect";
import Textarea from "../../../components/ui/Textarea";
import { formatDay, formatMoney, formatNumber } from "../../../utils/format";
import { headerRateText } from "../../../utils/taxRates";
import { toPartyOptions } from "../../../utils/documents";
import { NOTES_MAX, REASON_CHIPS, REASON_MAX } from "../returnForm";

const KINDS = [
  { value: "linked", label: "من فاتورة شراء", hint: "الأسعار والخصم والضريبة من الفاتورة — موصى به" },
  { value: "free", label: "بدون فاتورة", hint: "لبضاعة لا توجد فاتورتها في البرنامج" },
];

// A read-only header value (not in a <dl>): the fixed invoice of a linked return.
function ReadOnlyField({ label, children }) {
  return (
    <div>
      <span className="block text-sm font-medium text-slate-700">{label}</span>
      <p className="mt-1 text-sm text-slate-900">{children}</p>
    </div>
  );
}

// سبب الإرجاع: free text (max 250) + quick picks that fill it (like the stock adjustment reason).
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

// What a linked return takes from its invoice (read only).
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
  lists,
  ret,
  kindLocked,
  invoiceLocked,
  invoice,
  pickerInvoices,
  pickerLoading,
  disabled,
  onChange,
  onDateChange,
  onKindChange,
  onFilterSupplierChange,
  onInvoiceChange,
  onBranchChange,
}) {
  const supplierOptions = toPartyOptions(lists.suppliers);
  const isLinked = form.kind === "linked";

  function renderKind() {
    if (!kindLocked) {
      return (
        <RadioCards
          legend="نوع المرتجع"
          name="returnKind"
          options={KINDS}
          value={form.kind}
          onChange={onKindChange}
          disabled={disabled}
          className="sm:col-span-2 lg:col-span-3"
        />
      );
    }
    return (
      <div className="sm:col-span-2 lg:col-span-3">
        <span className="block text-sm font-medium text-slate-700">نوع المرتجع</span>
        <p className="mt-1 text-sm text-slate-900">{isLinked ? "من فاتورة شراء" : "بدون فاتورة"}</p>
        {ret && (
          <p className="mt-0.5 text-xs text-slate-500">
            النوع {isLinked ? "والفاتورة ثابتان" : "ثابت"} بعد الإنشاء: لتغييره احذف المسودة وأنشئ مرتجعًا جديدًا.
          </p>
        )}
      </div>
    );
  }

  function renderInvoicePicker() {
    if (invoiceLocked) {
      const code = invoice?.code ?? ret?.purchaseInvoice?.code;
      const supplierName = invoice?.supplier?.name ?? ret?.supplier?.name;
      return (
        <>
          <ReadOnlyField label="فاتورة الشراء">
            {code ? (
              <PageLink to={`/purchase-invoices/${form.purchaseInvoiceId}`} dir="ltr" className="font-medium text-primary hover:underline">
                {code}
              </PageLink>
            ) : (
              "—"
            )}
          </ReadOnlyField>
          <ReadOnlyField label="المورد">{supplierName ?? "—"}</ReadOnlyField>
        </>
      );
    }
    const invoiceOptions = pickerInvoices.map((item) => ({
      value: item.id,
      label: item.code,
      sub: `${item.supplier?.name ?? ""} · ${formatDay(item.invoiceDate)} · الصافي ${formatMoney(item.netTotal)} ${
        item.currency?.code ?? ""
      }${item.supplierInvoiceNumber ? ` · فاتورة المورد ${item.supplierInvoiceNumber}` : ""}`,
      keywords: `${item.supplier?.name ?? ""} ${item.supplierInvoiceNumber ?? ""}`,
    }));
    return (
      <>
        <SearchSelect
          label="المورد"
          value={form.filterSupplierId}
          onChange={onFilterSupplierChange}
          options={supplierOptions}
          emptyLabel="كل الموردين"
          placeholder="كل الموردين"
          disabled={disabled}
        />
        <div className="sm:col-span-1 lg:col-span-2">
          <SearchSelect
            label="فاتورة الشراء"
            required
            value={form.purchaseInvoiceId}
            onChange={onInvoiceChange}
            options={invoiceOptions}
            placeholder={pickerLoading ? "جارٍ التحميل..." : "ابحث برقم الفاتورة أو المورد"}
            missingLabel={invoice?.code ?? "فاتورة"}
            error={errors.purchaseInvoiceId}
            disabled={disabled}
          />
          <p className="mt-1 text-xs text-slate-500">تظهر أحدث 100 فاتورة مُرحّلة؛ اختر المورد لتضييق القائمة</p>
        </div>
      </>
    );
  }

  function renderFreeFields() {
    return (
      <>
        <SearchSelect
          label="المورد"
          required
          value={form.supplierId}
          onChange={(supplierId) => onChange({ supplierId })}
          options={supplierOptions}
          placeholder="ابحث بالاسم أو الكود"
          missingLabel={`${ret?.supplier?.name ?? "مورد"} (محذوف)`}
          error={errors.supplierId}
          disabled={disabled}
        />
        <BranchWarehouseFields
          form={form}
          errors={errors}
          branches={lists.branches}
          inventories={lists.inventories}
          savedBranchName={ret?.branch?.name}
          savedWarehouseName={ret?.warehouse?.name}
          disabled={disabled}
          onBranchChange={onBranchChange}
          onWarehouseChange={(warehouseId) => onChange({ warehouseId })}
        />
      </>
    );
  }

  return (
    <SectionCard title="بيانات المرتجع">
      <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {renderKind()}
        {isLinked ? renderInvoicePicker() : renderFreeFields()}
        {isLinked && invoice && <InvoiceBox invoice={invoice} />}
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
