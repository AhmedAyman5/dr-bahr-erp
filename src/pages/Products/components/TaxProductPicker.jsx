// The products checklist of «تعديل الضريبة» (mode «أصناف مختارة»): a search box (name / code / barcode, Arabic-aware)
// over a scrolling list of checkboxes, each with the product's code and its rate now. «اختار الظاهرين» adds every
// product the search shows; «مسح الاختيار» empties the choice. A product stays chosen while the search hides it.
// Usage: <TaxProductPicker products={products} selected={ids} onChange={setIds} error={errors.products} disabled={saving} />
import { useId, useState } from "react";
import Button from "../../../components/ui/Button";
import SearchInput from "../../../components/ui/SearchInput";
import { formatCount } from "../../../utils/format";
import { matchesAllWords } from "../../../utils/search";
import { rateLabel } from "../bulkTax";

function TaxProductPicker({ products, selected, onChange, error, disabled = false }) {
  const [search, setSearch] = useState("");
  const errorId = useId();
  const chosen = new Set(selected);
  const shown = products.filter((product) =>
    matchesAllWords(`${product.name} ${product.code} ${product.barcode ?? ""}`, search),
  );

  function toggle(id) {
    onChange(chosen.has(id) ? selected.filter((chosenId) => chosenId !== id) : [...selected, id]);
  }

  function chooseShown() {
    onChange([...selected, ...shown.map((product) => product.id).filter((id) => !chosen.has(id))]);
  }

  return (
    <div>
      <SearchInput
        value={search}
        onChange={setSearch}
        placeholder="ابحث بالاسم أو الكود أو الباركود"
        aria-label="ابحث عن صنف"
      />
      <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
        <span className="font-medium text-slate-700" aria-live="polite">
          اخترت {formatCount(selected.length, "صنف", "أصناف")}
        </span>
        <Button variant="ghost" size="sm" onClick={chooseShown} disabled={disabled || shown.length === 0}>
          اختار الظاهرين ({shown.length})
        </Button>
        <Button variant="ghost" size="sm" onClick={() => onChange([])} disabled={disabled || selected.length === 0}>
          مسح الاختيار
        </Button>
      </div>

      <ul
        aria-label="الأصناف"
        aria-describedby={error ? errorId : undefined}
        className={`mt-2 max-h-64 overflow-y-auto rounded-lg border ${error ? "border-red-600" : "border-slate-200"}`}
      >
        {shown.map((product) => (
          <li key={product.id} className="border-b border-slate-100 last:border-b-0">
            <label className="flex items-center gap-3 px-3 py-2 hover:bg-slate-50">
              <input
                type="checkbox"
                checked={chosen.has(product.id)}
                onChange={() => toggle(product.id)}
                disabled={disabled}
                className="h-4 w-4 shrink-0 rounded border-slate-300 accent-primary focus-visible:ring-2 focus-visible:ring-primary/40"
              />
              <span className="min-w-0 flex-1">
                <span className="block text-sm text-slate-900">{product.name}</span>
                <bdi dir="ltr" className="block text-xs text-slate-500">
                  {product.code}
                </bdi>
              </span>
              <span className="shrink-0 text-xs text-slate-500">{rateLabel(product.taxPercent)}</span>
            </label>
          </li>
        ))}
        {shown.length === 0 && <li className="px-3 py-4 text-center text-sm text-slate-500">مفيش صنف بالاسم ده</li>}
      </ul>
      {error && (
        <p id={errorId} className="mt-1 text-xs text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}

export default TaxProductPicker;
