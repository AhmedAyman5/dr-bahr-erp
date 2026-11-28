// The small "ملاحظة للبند" input under a line's product (max 250), opened by "+ ملاحظة للبند".
// Used by LinesTable and the linked return lines (pages/PurchaseReturns/components/InvoiceReturnLines).
// Usage: <LineNotesInput rowNumber={index + 1} value={line.notes} onChange={(notes) => update({ notes })}
//          error={errors[index]?.notes} disabled={saving} />
import { LINE_NOTES_MAX } from "../../utils/documentLines";

function LineNotesInput({ rowNumber, value, onChange, error, disabled }) {
  return (
    <div className="mt-1">
      <input
        aria-label={`ملاحظة البند ${rowNumber}`}
        placeholder="ملاحظة للبند"
        maxLength={LINE_NOTES_MAX}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        className={`w-full rounded-lg border px-2 py-1 text-xs outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 ${
          error ? "border-red-600" : "border-slate-300"
        }`}
      />
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}

export default LineNotesInput;
