// The header cards of the purchase cost form: «البيانات» (التاريخ · فاتورة الشراء · طريقة التوزيع) and «الدفع»
// («نقدي» → «اتدفع من» = the cash boxes and banks, never a van's custody · «آجل» → «المورد» = any supplier: the
// shipping company, the clearance agent …) + «المرجع» · «ملاحظات».
// The invoice: a picker of the newest 100 POSTED invoices, or read only when locked (opened from the invoice) or when
// the user can't list invoices. Under it: the goods' supplier + the warehouse of the loaded invoice.
// A list the user may not load (lists.cashAccounts / suppliers null) → the field read only + why.
import SectionCard from "../../../components/documents/SectionCard";
import DateInput from "../../../components/ui/DateInput";
import Input from "../../../components/ui/Input";
import PageLink from "../../../components/ui/PageLink";
import RadioCards from "../../../components/ui/RadioCards";
import SearchSelect from "../../../components/ui/SearchSelect";
import Select from "../../../components/ui/Select";
import { accountLabel } from "../../../utils/accounts";
import { toPartyOptions, withMissing } from "../../../utils/documents";
import { formatDay, formatMoney } from "../../../utils/format";
import { METHOD_OPTIONS, NOTES_MAX, PAYMENT_OPTIONS, REFERENCE_MAX, payableCashAccounts } from "../costForm";

const HINT = "mt-1 text-xs text-slate-500";

function InvoiceField({ form, errors, cost, invoice, picker, locked, disabled, onInvoiceChange }) {
  const savedCode = invoice?.code ?? cost?.purchaseInvoice?.code ?? "";
  const under = invoice ? (
    <p className={HINT}>
      المورد: {invoice.supplier?.name ?? "-"} · المخزن: {invoice.warehouse?.name ?? "-"} · بتاريخ {formatDay(invoice.invoiceDate)}
    </p>
  ) : null;
  if (locked || !picker) {
    return (
      <div>
        <span className="mb-1 block text-sm font-medium text-slate-700">فاتورة الشراء</span>
        <div className="rounded-lg border border-slate-300 bg-slate-100 px-3 py-2 text-sm">
          {form.purchaseInvoiceId ? (
            <PageLink to={`/purchase-invoices/${form.purchaseInvoiceId}`} dir="ltr" className="font-medium text-primary hover:underline">
              {savedCode || "…"}
            </PageLink>
          ) : (
            "—"
          )}
        </div>
        {errors.purchaseInvoiceId ? <p className="mt-1 text-xs text-red-600">{errors.purchaseInvoiceId}</p> : under}
        {!picker && !locked && <p className={HINT}>دورك مالوش صلاحية تشوف فواتير الشراء</p>}
      </div>
    );
  }
  const options = picker.invoices.map((item) => ({
    value: item.id,
    label: item.code,
    sub: `${item.supplier?.name ?? ""} · ${formatDay(item.invoiceDate)} · الصافي ${formatMoney(item.netTotal)} ${item.currency?.code ?? ""}`,
    keywords: `${item.supplier?.name ?? ""} ${item.supplierInvoiceNumber ?? ""}`,
  }));
  return (
    <div>
      <SearchSelect
        label="فاتورة الشراء"
        required
        value={form.purchaseInvoiceId}
        onChange={onInvoiceChange}
        options={options}
        placeholder={picker.loading ? "جارٍ التحميل..." : "ابحث برقم الفاتورة أو المورد"}
        missingLabel={savedCode || "فاتورة"}
        error={errors.purchaseInvoiceId || picker.error || undefined}
        disabled={disabled}
      />
      {!errors.purchaseInvoiceId && (under ?? <p className={HINT}>أحدث 100 فاتورة شراء مُرحّلة</p>)}
    </div>
  );
}

function PaymentField({ form, errors, lists, cost, disabled, onChange }) {
  if (form.payment === "CREDIT") {
    if (!lists.suppliers) {
      return (
        <div>
          <Input label="المورد" value={cost?.supplier?.name ?? "-"} readOnly />
          <p className={HINT}>دورك مالوش صلاحية تشوف الموردين</p>
        </div>
      );
    }
    return (
      <div>
        <SearchSelect
          label="المورد"
          required
          value={form.supplierId}
          onChange={(supplierId) => onChange({ supplierId })}
          options={toPartyOptions(lists.suppliers)}
          placeholder="ابحث باسم المورد أو الكود"
          missingLabel={cost?.supplier ? `${cost.supplier.name} (محذوف)` : "(محذوف)"}
          error={errors.supplierId}
          disabled={disabled}
        />
        {!errors.supplierId && <p className={HINT}>المبلغ بيزيد رصيد المورد: تدفعهوله بعدين بسند صرف</p>}
      </div>
    );
  }
  if (!lists.cashAccounts) {
    return (
      <div>
        <Input label="اتدفع من" value={cost?.cashAccount ? accountLabel(cost.cashAccount) : "-"} readOnly />
        <p className={HINT}>دورك مالوش صلاحية تشوف الخزن والبنوك</p>
      </div>
    );
  }
  const options = withMissing(
    payableCashAccounts(lists.cashAccounts).map((account) => ({ value: account.id, label: accountLabel(account) })),
    form.cashAccountId,
    cost?.cashAccount ? accountLabel(cost.cashAccount) : "",
  );
  return (
    <Select
      label="اتدفع من"
      required
      value={form.cashAccountId}
      onChange={(event) => onChange({ cashAccountId: event.target.value })}
      options={options.options}
      placeholder="اختار الخزنة أو البنك"
      error={errors.cashAccountId}
      readOnly={disabled}
      selectClassName={options.missing ? "text-slate-400" : ""}
    />
  );
}

function CostHeaderFields(props) {
  const { form, errors, disabled, onChange, onDateChange } = props;
  return (
    <>
      <SectionCard title="البيانات">
        <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <DateInput label="التاريخ" required value={form.costDate} onChange={onDateChange} error={errors.costDate} disabled={disabled} />
          <div className="lg:col-span-3">
            <InvoiceField {...props} />
          </div>
          <RadioCards
            legend="طريقة التوزيع"
            name="allocationMethod"
            required
            options={METHOD_OPTIONS}
            value={form.allocationMethod}
            onChange={(allocationMethod) => onChange({ allocationMethod })}
            error={errors.allocationMethod}
            disabled={disabled}
            className="sm:col-span-2 lg:col-span-4"
          />
        </div>
      </SectionCard>
      <SectionCard title="الدفع">
        <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <RadioCards
            legend="الدفع"
            name="payment"
            required
            options={PAYMENT_OPTIONS}
            value={form.payment}
            onChange={(payment) => onChange({ payment })}
            disabled={disabled}
            className="sm:col-span-2"
          />
          <div className="sm:col-span-2">
            <PaymentField {...props} />
          </div>
          <Input
            label="المرجع"
            placeholder="رقم البوليصة أو الإيصال"
            maxLength={REFERENCE_MAX}
            value={form.reference}
            onChange={(event) => onChange({ reference: event.target.value })}
            error={errors.reference}
            disabled={disabled}
          />
          <Input
            label="ملاحظات"
            maxLength={NOTES_MAX}
            value={form.notes}
            onChange={(event) => onChange({ notes: event.target.value })}
            error={errors.notes}
            disabled={disabled}
            className="sm:col-span-2 lg:col-span-3"
          />
        </div>
      </SectionCard>
    </>
  );
}

export default CostHeaderFields;
