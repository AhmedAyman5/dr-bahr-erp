// The totals of a document (الإجمالي · الخصم · الضريبة · الصافي), under the lines on the inline-end side.
//
// Details page (read only, the SERVER's values, API strings):
//   <TotalsBox subTotal={q.subTotal} discountValue={q.discountValue} discountPercent={q.discountPercent}
//              taxValue={q.taxValue} taxPercent={q.taxPercent} taxes={q.taxes} netTotal={q.netTotal} />
//
// Form (live preview from utils/documentTotals + the discount input):
//   <TotalsBox subTotal={p.subTotal} discountValue={p.discountValue} taxValue={p.taxValue} netTotal={p.netTotal}
//              taxPercent={p.taxPercent} taxes={p.taxes}
//              editor={{ discountType, discount, errors: { discount }, disabled, onDiscountTypeChange, onDiscountChange }} />
//   editor.discountType: "percent" | "amount" (toggle "نسبة %" / "مبلغ"); the text is the typed value.
//
// Week 9 (doc/week9/tax-per-line.txt): the rate lives on every LINE (there is no header tax input any more).
// «الضريبة» shows the header rate ("الضريبة (14%)": the rate shared by all the lines) or «متعددة» when it is null
// (the lines differ); under it a small table from `taxes` (the answer's on a details page, the preview's on a form):
// «النسبة» | «الخاضع للضريبة» | «قيمة الضريبة», one row per rate (0 → «معفي (0%)»), shown for one row too. Never
// computed here: the rows are given.
//
// extraRows (invoices / returns): rows under الصافي, e.g. المدفوع / المتبقي:
//   { key, label, value, strong?, hint? }  → the amount (+ a small gray hint under it: "مدفوع بالكامل")
//   { key, label, input: { value, onChange(text), error, disabled, hint? } } → an amount input (the typed text), e.g.
//                                            the المدفوع of a credit invoice; aria-label = the label; hint = a small
//                                            gray line under it (returns: "اتركه 0 لو ...")
// A value null / undefined shows "—" (e.g. a preview that can't be computed yet).
//
// A form whose discount / tax are NOT typed (a return linked to an invoice: they come from the invoice):
//   <TotalsBox {...previewTotals} discountPercent={invoice.discountPercent} taxPercent={invoice.taxPercent}
//              preview ratesNote="من الفاتورة" />
//   preview   → the "معاينة" caption without an editor;  ratesNote → a small gray note after الخصم / الضريبة.
//
// currencyCaption: the line at the bottom (default "المبالغ بالعملة الأساسية"); a document in another currency
// names it, e.g. "المبالغ بعملة: دولار أمريكي (USD)".
import { formatMoney } from "../../utils/format";
import { TAXES_HEADERS, headerRateText, taxesRowRate } from "../../utils/taxRates";

const INPUT_CLASSES =
  "w-24 rounded-lg border px-2 py-1 text-sm outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20";

function Money({ value, className = "" }) {
  const text = value === null || value === undefined ? "—" : formatMoney(value);
  return (
    <span dir="ltr" className={className}>
      {text}
    </span>
  );
}

// "10%" for a percent above 0, nothing otherwise.
function percentLabel(value) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? ` (${Number(number.toFixed(2))}%)` : "";
}

function Row({ label, children, strong = false }) {
  return (
    <div className={`flex items-start justify-between gap-4 py-1.5 ${strong ? "text-base font-bold text-slate-900" : "text-sm text-slate-700"}`}>
      <span>{label}</span>
      <span className="text-end">{children}</span>
    </div>
  );
}

// "الضريبة (14%)" / "الضريبة (متعددة)"; without lines (no rate, no taxes) just "الضريبة".
function taxLabel(taxPercent, taxes) {
  if ((taxPercent === null || taxPercent === undefined) && !taxes?.length) return "الضريبة";
  return `الضريبة (${headerRateText(taxPercent)})`;
}

// The taxes table under «الضريبة»: one row per rate (the server's / the preview's rows, never computed here).
function TaxesTable({ taxes }) {
  return (
    <table className="mb-1 w-full text-xs text-slate-600" aria-label="الضريبة حسب النسبة">
      <thead>
        <tr className="text-slate-500">
          {TAXES_HEADERS.map((header, index) => (
            <th key={header} scope="col" className={`py-0.5 font-medium ${index === 0 ? "text-start" : "text-end"}`}>
              {header}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {taxes.map((row) => (
          <tr key={row.taxPercent}>
            <td className="py-0.5">{taxesRowRate(row.taxPercent)}</td>
            <td className="py-0.5 text-end">
              <Money value={row.taxableAmount} />
            </td>
            <td className="py-0.5 text-end">
              <Money value={row.taxValue} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// An extra row with an amount input (المدفوع).
function InputRow({ label, input }) {
  return (
    <div className="py-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm text-slate-700">{label}</span>
        <input
          aria-label={label}
          inputMode="decimal"
          dir="ltr"
          autoComplete="off"
          value={input.value}
          onChange={(event) => input.onChange(event.target.value)}
          disabled={input.disabled}
          aria-invalid={Boolean(input.error)}
          className={`${INPUT_CLASSES} ${input.error ? "border-red-600" : "border-slate-300"}`}
        />
      </div>
      {input.error && <p className="mt-1 text-xs text-red-600">{input.error}</p>}
      {input.hint && <p className="mt-1 text-xs text-slate-500">{input.hint}</p>}
    </div>
  );
}

// The small "نسبة %" / "مبلغ" toggle of the header discount.
function DiscountTypeToggle({ value, onChange, disabled }) {
  const options = [
    { value: "percent", label: "نسبة %" },
    { value: "amount", label: "مبلغ" },
  ];
  return (
    <div role="radiogroup" aria-label="نوع الخصم" className="inline-flex rounded-lg border border-slate-300 p-0.5">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          disabled={disabled}
          onClick={() => onChange(option.value)}
          className={`rounded-md px-2 py-0.5 text-xs font-medium outline-none focus-visible:ring-2 focus-visible:ring-primary/40 ${
            value === option.value ? "bg-primary text-white" : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

function TotalsBox({
  subTotal,
  discountValue,
  discountPercent,
  taxValue,
  taxPercent,
  taxes,
  netTotal,
  editor,
  extraRows = [],
  currencyCaption = "المبالغ بالعملة الأساسية",
  preview = false,
  ratesNote = "",
}) {
  // "الخصم (10%)" / "الضريبة (متعددة)" + the optional gray note ("من الفاتورة").
  function withNote(text) {
    return (
      <>
        {text}
        {ratesNote && <span className="ms-1 text-xs text-slate-400">{ratesNote}</span>}
      </>
    );
  }

  return (
    <div className="ms-auto w-full max-w-sm rounded-card border border-surface-border bg-surface shadow-card p-4" role="group" aria-label="الإجماليات">
      <Row label="الإجمالي">
        <Money value={subTotal} />
      </Row>

      {editor ? (
        <div className="border-t border-slate-100 py-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm text-slate-700">الخصم</span>
            <DiscountTypeToggle value={editor.discountType} onChange={editor.onDiscountTypeChange} disabled={editor.disabled} />
            <input
              aria-label={editor.discountType === "percent" ? "نسبة الخصم %" : "قيمة الخصم"}
              inputMode="decimal"
              dir="ltr"
              value={editor.discount}
              onChange={(event) => editor.onDiscountChange(event.target.value)}
              disabled={editor.disabled}
              aria-invalid={Boolean(editor.errors?.discount)}
              className={`${INPUT_CLASSES} ${editor.errors?.discount ? "border-red-600" : "border-slate-300"}`}
            />
          </div>
          {editor.errors?.discount && <p className="mt-1 text-xs text-red-600">{editor.errors.discount}</p>}
          <div className="mt-1 flex justify-between text-sm text-slate-500">
            <span>قيمة الخصم</span>
            <Money value={discountValue} />
          </div>
        </div>
      ) : (
        <Row label={withNote(`الخصم${percentLabel(discountPercent)}`)}>
          <Money value={discountValue} />
        </Row>
      )}

      <div className={editor ? "border-t border-slate-100" : ""}>
        <Row label={withNote(taxLabel(taxPercent, taxes))}>
          <Money value={taxValue} />
        </Row>
      </div>
      {taxes?.length > 0 && <TaxesTable taxes={taxes} />}

      <div className="mt-1 border-t border-slate-200 pt-1">
        <Row label="الصافي" strong>
          <Money value={netTotal} className="text-lg" />
        </Row>
        {extraRows.map((row) =>
          row.input ? (
            <InputRow key={row.key} label={row.label} input={row.input} />
          ) : (
            <Row key={row.key} label={row.label} strong={row.strong}>
              <Money value={row.value} />
              {row.hint && <span className="block text-xs font-normal text-slate-500">{row.hint}</span>}
            </Row>
          ),
        )}
      </div>

      {(editor || preview) && <p className="mt-2 text-xs text-slate-500">معاينة — يحسب البرنامج الإجماليات النهائية عند الحفظ</p>}
      <p className="mt-1 text-xs text-slate-400">{currencyCaption}</p>
    </div>
  );
}

export default TotalsBox;
