// The filters card of the purchase costs list: بحث (code / المرجع) · الحالة · فاتورة الشراء (the newest 100 POSTED,
// purchase-invoices.view) · «المدفوع له» (the PAYEE paid on credit — NOT the goods' supplier; suppliers.view) ·
// الفرع (hidden for a scoped user) · من / إلى. A list the user may not load (null) → that filter is hidden.
import ClearFiltersButton from "../../../components/ui/ClearFiltersButton";
import DateRangeInputs from "../../../components/ui/DateRangeInputs";
import SearchInput from "../../../components/ui/SearchInput";
import SearchSelect from "../../../components/ui/SearchSelect";
import Select from "../../../components/ui/Select";
import { toPartyOptions } from "../../../utils/documents";
import { formatDay } from "../../../utils/format";
import { DOCUMENT_STATUSES } from "../../../utils/labels";

function PurchaseCostsFilters({ filters, lists, scoped, searchText, dateRange, anyFilter, onSearch, onChange, onClear }) {
  const invoiceOptions = (lists.invoices ?? []).map((item) => ({
    value: item.id,
    label: item.code,
    sub: `${item.supplier?.name ?? ""} · ${formatDay(item.invoiceDate)}`,
    keywords: item.supplier?.name ?? "",
  }));
  return (
    <div className="mb-4 rounded-card border border-surface-border bg-surface shadow-card p-4">
      <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2">
          <span className="mb-1 block text-sm font-medium text-slate-700">بحث</span>
          <SearchInput value={searchText} onChange={onSearch} placeholder="ابحث برقم المستند أو المرجع" />
        </div>
        <Select
          label="الحالة"
          value={filters.status}
          onChange={(event) => onChange({ status: event.target.value })}
          options={DOCUMENT_STATUSES}
          placeholder="كل الحالات"
        />
        {lists.invoices && (
          <SearchSelect
            label="فاتورة الشراء"
            value={filters.purchaseInvoiceId}
            onChange={(purchaseInvoiceId) => onChange({ purchaseInvoiceId })}
            options={invoiceOptions}
            emptyLabel="كل الفواتير"
            placeholder="كل الفواتير"
            missingLabel="فاتورة مختارة"
          />
        )}
        {lists.suppliers && (
          <SearchSelect
            label="المدفوع له"
            value={filters.supplierId}
            onChange={(supplierId) => onChange({ supplierId })}
            options={toPartyOptions(lists.suppliers)}
            emptyLabel="كل الموردين"
            placeholder="كل الموردين"
            missingLabel="مورد محذوف"
          />
        )}
        {!scoped && (
          <Select
            label="الفرع"
            value={filters.branchId}
            onChange={(event) => onChange({ branchId: event.target.value })}
            options={lists.branches.map((branch) => ({ value: branch.id, label: branch.name }))}
            placeholder="كل الفروع"
          />
        )}
        <DateRangeInputs range={dateRange} />
      </div>
      {anyFilter && (
        <div className="mt-4 flex justify-end">
          <ClearFiltersButton onClick={onClear} />
        </div>
      )}
    </div>
  );
}

export default PurchaseCostsFilters;
