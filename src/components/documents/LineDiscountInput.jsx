// The "خصم البند" cell of LinesTable (LinesTable's own piece, not used elsewhere): a "%" / "مبلغ" toggle ABOVE one
// input (stacked: with Week 9's «الضريبة %» column the lines still fit 1280×720); empty = no discount. onChange(changes) merges into the line: { discount } or { discountType }.
// Usage: <LineDiscountInput line={line} rowNumber={index + 1} error={errors[index]?.discount} disabled={disabled}
//          onChange={(changes) => updateLine(index, changes)} />
const DECIMAL_INPUT = { inputMode: "decimal", dir: "ltr", autoComplete: "off" };
const TYPES = [
  { value: "percent", label: "%" },
  { value: "amount", label: "مبلغ" },
];

// The "%" / "مبلغ" toggle of a line discount.
function DiscountTypeToggle({ value, onChange, disabled, rowNumber }) {
  return (
    <div role="radiogroup" aria-label={`نوع خصم البند ${rowNumber}`} className="inline-flex shrink-0 rounded-lg border border-slate-300 p-0.5">
      {TYPES.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          disabled={disabled}
          onClick={() => onChange(option.value)}
          className={`rounded-md px-1.5 py-1 text-xs font-medium outline-none focus-visible:ring-2 focus-visible:ring-primary/40 ${
            value === option.value ? "bg-primary text-white" : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

function LineDiscountInput({ line, rowNumber, error, disabled, onChange }) {
  return (
    <div className="w-20">
      <div className="flex flex-col items-start gap-1">
        <DiscountTypeToggle
          value={line.discountType}
          onChange={(discountType) => onChange({ discountType })}
          disabled={disabled}
          rowNumber={rowNumber}
        />
        <input
          aria-label={`${line.discountType === "percent" ? "نسبة خصم" : "قيمة خصم"} البند ${rowNumber}`}
          {...DECIMAL_INPUT}
          value={line.discount}
          onChange={(event) => onChange({ discount: event.target.value })}
          disabled={disabled}
          aria-invalid={Boolean(error)}
          className={`w-full min-w-0 rounded-lg border bg-white px-2 py-2 text-sm outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20 ${
            error ? "border-red-600" : "border-slate-300"
          }`}
        />
      </div>
      {error && <p className="mt-1 whitespace-normal text-xs text-red-600">{error}</p>}
    </div>
  );
}

export default LineDiscountInput;
