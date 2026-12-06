// A choice shown as radio cards (2 options side by side, each with a gray hint): طريقة الدفع, نوع المرتجع.
// Usage:
//   <RadioCards
//     legend="طريقة الدفع"
//     name="paymentType"
//     required                                         // the red * after the legend
//     options={[{ value: "CASH", label: "نقدي", hint: "المدفوع = صافي الفاتورة" }, ...]}
//     value={form.paymentType}                         // "" = nothing chosen yet
//     onChange={(paymentType) => change({ paymentType })}
//     error={errors.paymentType}
//     disabled={saving}
//     className="lg:col-span-2"                        // the fieldset's place in the form grid
//     columnsClassName="sm:grid-cols-3"                // optional: 3 options side by side (default 2 columns)
//   />
function RadioCards({
  legend,
  name,
  options,
  value,
  onChange,
  required = false,
  error,
  disabled = false,
  className,
  columnsClassName = "sm:grid-cols-2",
}) {
  return (
    <fieldset className={className}>
      <legend className="mb-1 block text-sm font-medium text-slate-700">
        {legend}
        {required && <span className="ms-1 text-red-600">*</span>}
      </legend>
      <div className={`grid grid-cols-1 gap-3 ${columnsClassName}`}>
        {options.map((option) => {
          const checked = value === option.value;
          return (
            <label
              key={option.value}
              className={`flex cursor-pointer items-start gap-2 rounded-lg border p-3 transition-colors ${
                checked ? "border-primary bg-primary-soft" : "border-slate-300 hover:bg-slate-50"
              }`}
            >
              <input
                type="radio"
                name={name}
                value={option.value}
                checked={checked}
                onChange={() => onChange(option.value)}
                disabled={disabled}
                className="mt-1 accent-primary"
              />
              <span>
                <span className="block text-sm font-semibold text-slate-900">{option.label}</span>
                <span className="block text-xs text-slate-500">{option.hint}</span>
              </span>
            </label>
          );
        })}
      </div>
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </fieldset>
  );
}

export default RadioCards;
