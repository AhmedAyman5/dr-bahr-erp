// The filters card of the scrap notes list: الحالة · الفرع (hidden for a scoped user) · المخزن (his warehouses when
// scoped, the damaged first) · الصنف (products.view) · السبب · المورد المسؤول (suppliers.view) · من / إلى.
// No search box: the API has none. Changing a filter applies it at once (the page's setFilters); a branch change
// clears a warehouse of another branch.
import ClearFiltersButton from "../../../components/ui/ClearFiltersButton";
import DateRangeInputs from "../../../components/ui/DateRangeInputs";
import SearchSelect from "../../../components/ui/SearchSelect";
import Select from "../../../components/ui/Select";
import { toPartyOptions } from "../../../utils/documents";
import { DOCUMENT_STATUSES, SCRAP_REASONS } from "../../../utils/labels";
import { toWarehouseOptions } from "../scrapNoteHelpers";

// lists = { branches, inventories (already scoped), products | null, suppliers | null }
function ScrapNotesFilters({ filters, lists, scoped, dateRange, anyFilter, onChange, onClear }) {
  const branchOptions = lists.branches.map((branch) => ({ value: branch.id, label: branch.name }));
  const warehouses = filters.branchId
    ? lists.inventories.filter((inventory) => inventory.branchId === filters.branchId)
    : lists.inventories;
  const productOptions = (lists.products ?? []).map((product) => ({
    value: product.id,
    label: product.name,
    sub: product.code,
    keywords: product.code,
  }));

  function changeBranch(branchId) {
    const changes = { branchId };
    const warehouse = lists.inventories.find((inventory) => inventory.id === filters.warehouseId);
    if (branchId && warehouse && warehouse.branchId !== branchId) changes.warehouseId = "";
    onChange(changes);
  }

  return (
    <div className="mb-4 rounded-card border border-surface-border bg-surface shadow-card p-4">
      <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Select
          label="الحالة"
          value={filters.status}
          onChange={(event) => onChange({ status: event.target.value })}
          options={DOCUMENT_STATUSES}
          placeholder="كل الحالات"
        />
        {!scoped && (
          <Select
            label="الفرع"
            value={filters.branchId}
            onChange={(event) => changeBranch(event.target.value)}
            options={branchOptions}
            placeholder="كل الفروع"
          />
        )}
        <Select
          label="المخزن"
          value={filters.warehouseId}
          onChange={(event) => onChange({ warehouseId: event.target.value })}
          options={toWarehouseOptions(warehouses, lists.branches)}
          placeholder="كل المخازن"
        />
        <Select
          label="السبب"
          value={filters.reason}
          onChange={(event) => onChange({ reason: event.target.value })}
          options={SCRAP_REASONS}
          placeholder="كل الأسباب"
        />
        {lists.products && (
          <SearchSelect
            label="الصنف"
            value={filters.productId}
            onChange={(productId) => onChange({ productId })}
            options={productOptions}
            emptyLabel="كل الأصناف"
            placeholder="ابحث باسم الصنف أو الكود"
          />
        )}
        {lists.suppliers && (
          <SearchSelect
            label="المورد المسؤول"
            value={filters.supplierId}
            onChange={(supplierId) => onChange({ supplierId })}
            options={toPartyOptions(lists.suppliers)}
            emptyLabel="كل الموردين"
            placeholder="ابحث باسم المورد أو الكود"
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

export default ScrapNotesFilters;
