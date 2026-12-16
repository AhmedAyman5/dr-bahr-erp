// The filters card of the maintenance orders list: بحث (code / serial number / complaint, 400 ms) · الحالة · الضمان ·
// الفرع (hidden for a scoped user) · العميل (customers.view) · الصنف (products.view) · الفني (employees.view or
// users.manage) · من / إلى (the received date). A list the user may not load = no filter (lists.<x> null).
// Changing a filter applies it at once (the page's onChange).
import ClearFiltersButton from "../../../components/ui/ClearFiltersButton";
import DateRangeInputs from "../../../components/ui/DateRangeInputs";
import SearchInput from "../../../components/ui/SearchInput";
import SearchSelect from "../../../components/ui/SearchSelect";
import Select from "../../../components/ui/Select";
import { toPartyOptions } from "../../../utils/documents";
import { MAINTENANCE_STATUSES } from "../../../utils/labels";

const WARRANTY_OPTIONS = [
  { value: "true", label: "في الضمان" },
  { value: "false", label: "برا الضمان" },
];

// lists = { branches, customers | null, products | null, employees | null }
function MaintenanceFilters({ filters, lists, scoped, searchText, onSearch, dateRange, anyFilter, onChange, onClear }) {
  const productOptions = (lists.products ?? [])
    .filter((product) => product.itemType === "STOCK")
    .map((product) => ({ value: product.id, label: product.name, sub: product.code, keywords: product.code }));
  const employeeOptions = (lists.employees ?? []).map((employee) => ({
    value: employee.id,
    label: employee.fullName,
    sub: employee.code,
    keywords: employee.code,
  }));

  return (
    <div className="mb-4 rounded-card border border-surface-border bg-surface shadow-card p-4">
      <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2">
          <span className="mb-1 block text-sm font-medium text-slate-700">بحث</span>
          <SearchInput value={searchText} onChange={onSearch} placeholder="ابحث برقم الأمر أو الرقم التسلسلي أو الشكوى" />
        </div>
        <Select
          label="الحالة"
          value={filters.status}
          onChange={(event) => onChange({ status: event.target.value })}
          options={MAINTENANCE_STATUSES}
          placeholder="كل الحالات"
        />
        <Select
          label="الضمان"
          value={filters.underWarranty}
          onChange={(event) => onChange({ underWarranty: event.target.value })}
          options={WARRANTY_OPTIONS}
          placeholder="الكل"
        />
        {!scoped && (
          <Select
            label="الفرع"
            value={filters.branchId}
            onChange={(event) => onChange({ branchId: event.target.value })}
            options={lists.branches.map((branch) => ({ value: branch.id, label: branch.name }))}
            placeholder="كل الفروع"
          />
        )}
        {lists.customers && (
          <SearchSelect
            label="العميل"
            value={filters.customerId}
            onChange={(customerId) => onChange({ customerId })}
            options={toPartyOptions(lists.customers)}
            emptyLabel="كل العملاء"
            placeholder="ابحث باسم العميل أو الكود"
          />
        )}
        {lists.products && (
          <SearchSelect
            label="الصنف"
            value={filters.productId}
            onChange={(productId) => onChange({ productId })}
            options={productOptions}
            emptyLabel="كل الأصناف"
            placeholder="ابحث باسم الصنف أو الكود"
            missingLabel="صنف محذوف"
          />
        )}
        {lists.employees && (
          <SearchSelect
            label="الفني"
            value={filters.technicianId}
            onChange={(technicianId) => onChange({ technicianId })}
            options={employeeOptions}
            emptyLabel="كل الفنيين"
            placeholder="ابحث باسم الفني"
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

export default MaintenanceFilters;
