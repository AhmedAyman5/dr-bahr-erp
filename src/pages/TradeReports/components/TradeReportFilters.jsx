// The filters of a trade report (grid items of components/reports/ReportFrame FiltersCard): تجميع حسب · من / إلى +
// PeriodPresets (like the income statement) ·
// الفرع (ReportScopeFilters, no warehouse) · العميل | المورد · الصنف · التصنيف · المستخدم (sales only).
// A list the user may not read is null (not requested: week6flow section 8) → its filter is NOT shown.
// lists = { branches, categories, products | null, parties | null, users | null }; onChange(changes) merges.
import DateRangeInputs from "../../../components/ui/DateRangeInputs";
import SearchSelect from "../../../components/ui/SearchSelect";
import Select from "../../../components/ui/Select";
import PeriodPresets from "../../../components/reports/PeriodPresets";
import ReportScopeFilters from "../../../components/reports/ReportScopeFilters";
import { GROUP_BY_LABELS } from "../tradeReportKinds";

function TradeReportFilters({ kind, lists, filters, onChange, dateRange }) {
  return (
    <>
      <Select
        label="تجميع حسب"
        required
        value={filters.groupBy}
        onChange={(event) => onChange({ groupBy: event.target.value })}
        options={kind.groupByOptions.map((value) => ({ value, label: GROUP_BY_LABELS[value] }))}
      />
      <DateRangeInputs range={dateRange} />
      <PeriodPresets range={dateRange} className="sm:col-span-2 lg:col-span-1" />
      <ReportScopeFilters branches={lists.branches} warehouses={[]} value={filters} onChange={onChange} />
      {lists.parties && (
        <SearchSelect
          label={kind.party.label}
          value={filters.partyId}
          onChange={(value) => onChange({ partyId: value })}
          options={lists.parties.map((party) => ({ value: party.id, label: party.name, sub: party.code }))}
          emptyLabel={kind.party.emptyLabel}
          placeholder="ابحث بالاسم أو الكود"
        />
      )}
      {lists.products && (
        <SearchSelect
          label="الصنف"
          value={filters.productId}
          onChange={(value) => onChange({ productId: value })}
          options={lists.products.map((product) => ({
            value: product.id,
            label: product.name,
            sub: product.code,
            keywords: `${product.code ?? ""} ${product.barcode ?? ""}`,
          }))}
          emptyLabel="كل الأصناف"
          placeholder="ابحث بالاسم أو الكود أو الباركود"
        />
      )}
      <Select
        label="التصنيف"
        value={filters.categoryId}
        onChange={(event) => onChange({ categoryId: event.target.value })}
        options={lists.categories.map((category) => ({ value: category.id, label: category.name }))}
        placeholder="كل التصنيفات"
      />
      {lists.users && (
        <Select
          label="المستخدم"
          value={filters.userId}
          onChange={(event) => onChange({ userId: event.target.value })}
          options={lists.users.map((user) => ({ value: user.id, label: user.username }))}
          placeholder="كل المستخدمين"
        />
      )}
    </>
  );
}

export default TradeReportFilters;
