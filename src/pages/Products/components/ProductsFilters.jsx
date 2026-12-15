// The filters bar above the products table: التصنيف · النوع · the search (name / code / barcode) + how many show.
// The page keeps the values (they work together: productFilters.js).
// Usage: <ProductsFilters categories={categories} categoryId={…} itemType={…} search={…} count={n}
//          onCategoryChange={…} onTypeChange={…} onSearchChange={…} />
import SearchInput from "../../../components/ui/SearchInput";
import Select from "../../../components/ui/Select";
import { ITEM_TYPES } from "../../../utils/labels";

function ProductsFilters({ categories, categoryId, itemType, search, count, onCategoryChange, onTypeChange, onSearchChange }) {
  const categoryOptions = categories.map((category) => ({ value: category.id, label: category.name }));

  return (
    <div className="mb-4 flex flex-wrap items-center gap-4">
      <Select
        aria-label="تصفية حسب التصنيف"
        value={categoryId}
        onChange={(event) => onCategoryChange(event.target.value)}
        options={categoryOptions}
        placeholder="كل التصنيفات"
        className="w-full max-w-48"
      />
      <Select
        aria-label="تصفية حسب النوع"
        value={itemType}
        onChange={(event) => onTypeChange(event.target.value)}
        options={ITEM_TYPES}
        placeholder="كل الأنواع"
        className="w-full max-w-40"
      />
      <SearchInput value={search} onChange={onSearchChange} placeholder="ابحث بالاسم أو الكود أو الباركود" />
      <span className="text-sm text-slate-500">عدد الأصناف: {count}</span>
    </div>
  );
}

export default ProductsFilters;
