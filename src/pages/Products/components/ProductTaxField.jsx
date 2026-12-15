// «نسبة الضريبة %» of the product form (Week 9, FRONTEND_WEEK9_READ_FIRST PART 1 A): the rate each NEW document line
// of this product starts with. «معفي» beside it when the rate is 0; the hint says old documents keep their rates.
// Usage: <ProductTaxField value={form.taxPercent} onChange={handleChange} error={fieldErrors.taxPercent} />
import Input from "../../../components/ui/Input";
import { validateTaxPercent } from "../productForm";

export const TAX_HINT = "تغيير النسبة بيأثر على المستندات الجديدة بس";

function ProductTaxField({ value, onChange, error }) {
  const exempt = validateTaxPercent(value) === "" && Number(value) === 0;

  return (
    <div>
      <div className="flex items-start gap-2">
        <Input
          label="نسبة الضريبة %"
          name="taxPercent"
          inputMode="decimal"
          dir="ltr"
          value={value}
          onChange={onChange}
          error={error}
          required
          className="min-w-0 flex-1"
        />
        {exempt && (
          <span className="mt-8 shrink-0 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
            معفي
          </span>
        )}
      </div>
      {!error && <p className="mt-1 text-xs text-slate-500">{TAX_HINT}</p>}
    </div>
  );
}

export default ProductTaxField;
