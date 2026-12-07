// The header fields of the sales quotation form (card "بيانات العرض"). Only the fields: the state, validation and
// saving live in QuotationEditor. "فئة السعر" (priceLevel) is screen only: it fills the empty prices of the lines
// (utils/salesPrices.js) and is never sent.
// A saved customer / branch / warehouse that is no longer active (deleted) stays visible as "<name> (محذوف)"
// in gray (names from the quotation); saving then explains it (DOES_NOT_EXIST).
import SectionCard from "../../../components/documents/SectionCard";
import DateInput from "../../../components/ui/DateInput";
import SearchSelect from "../../../components/ui/SearchSelect";
import Select from "../../../components/ui/Select";
import Textarea from "../../../components/ui/Textarea";
import useSessionUser from "../../../hooks/useSessionUser";
import { getBranchWarehouses, toPartyOptions, withMissing } from "../../../utils/documents";
import { isBranchScoped } from "../../../utils/permissions";
import { NOTES_MAX } from "../quotationForm";
import { PRICE_LEVELS } from "../../../utils/salesPrices";

function QuotationHeaderFields({
  form,
  errors,
  lists,
  quotation,
  priceLevel,
  disabled,
  onChange,
  onDateChange,
  onPriceLevelChange,
}) {
  const customerOptions = toPartyOptions(lists.customers);
  // Branch scope (Week 5): lists = his branch / warehouses only (the Form page); his branch is shown disabled.
  const branchLocked = isBranchScoped(useSessionUser());
  const branches = withMissing(
    lists.branches.map((branch) => ({ value: branch.id, label: branch.name })),
    form.branchId,
    quotation?.branch?.name,
  );
  const warehouses = withMissing(
    getBranchWarehouses(lists.inventories, form.branchId).map((item) => ({ value: item.id, label: item.name })),
    form.warehouseId,
    quotation?.warehouse?.name,
  );

  return (
    <SectionCard title="بيانات العرض">
      <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <SearchSelect
          label="العميل"
          required
          value={form.customerId}
          onChange={(customerId) => onChange({ customerId })}
          options={customerOptions}
          placeholder="ابحث بالاسم أو الكود"
          missingLabel={`${quotation?.customer?.name ?? "عميل"} (محذوف)`}
          error={errors.customerId}
          disabled={disabled}
        />
        <DateInput
          label="تاريخ العرض"
          required
          value={form.quotationDate}
          onChange={(value, flags) => onDateChange("quotationDate", value, flags)}
          error={errors.quotationDate}
          disabled={disabled}
        />
        <DateInput
          label="صالح حتى"
          value={form.validUntil}
          onChange={(value, flags) => onDateChange("validUntil", value, flags)}
          error={errors.validUntil}
          disabled={disabled}
        />
        <Select
          label="الفرع"
          required
          value={form.branchId}
          // Another branch → its warehouses: the chosen warehouse is cleared.
          onChange={(event) => onChange({ branchId: event.target.value, warehouseId: "" })}
          options={branches.options}
          placeholder="اختر الفرع"
          error={errors.branchId}
          readOnly={disabled || branchLocked}
          selectClassName={branches.missing ? "text-slate-400" : ""}
        />
        <div>
          <Select
            label="المخزن"
            value={form.warehouseId}
            onChange={(event) => onChange({ warehouseId: event.target.value })}
            options={warehouses.options}
            placeholder="بدون مخزن"
            error={errors.warehouseId}
            readOnly={!form.branchId || disabled}
            selectClassName={warehouses.missing ? "text-slate-400" : ""}
          />
          <p className="mt-1 text-xs text-slate-500">اختياري — يُطلب عند التحويل لفاتورة إن لم يُحدَّد</p>
        </div>
        <div>
          <Select
            label="فئة السعر"
            value={priceLevel}
            onChange={(event) => onPriceLevelChange(event.target.value)}
            options={PRICE_LEVELS}
            readOnly={disabled}
          />
          <p className="mt-1 text-xs text-slate-500">تملأ سعر البيع تلقائيًا، ويمكنك تعديله</p>
        </div>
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

export default QuotationHeaderFields;
