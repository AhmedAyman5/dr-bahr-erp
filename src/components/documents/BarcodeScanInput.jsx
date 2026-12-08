// "مسح باركود": the scan box above the lines of a purchase / sales quotation or invoice (rendered by LinesTable when
// the page passes barcodeLookup). A scanner types the code and sends Enter; a user may type it and press Enter.
// Presentational: the request is the PAGE's API function (lookup), this file never imports the API.
//
// Usage (inside LinesTable):
//   <BarcodeScanInput lookup={getProductByBarcode} onFound={addScanned} disabled={saving} />
//   lookup(code)   → GET /products/barcode/:barcode data = { product, unit, factor } (404 = an unknown barcode)
//   onFound(data)  → "added" | "increased" | "unavailable" (the product is not in this document's product list)
//
// Behaviour: Enter never submits the form; an empty box does nothing; while the request runs the box is read only.
// Found → the box is cleared and keeps the focus + a green "اتضاف: …" / "زادت الكمية: …" that hides by itself.
// Not found / unavailable / another error → a red text under the box, the code stays selected (scan again at once).
// Hidden without products.view (the endpoint's permission).
import { useEffect, useId, useRef, useState } from "react";
import { ScanBarcode } from "lucide-react";
import useAutoHideMessage from "../../hooks/useAutoHideMessage";
import useSessionUser from "../../hooks/useSessionUser";
import { getErrorMessage, isNotFoundError } from "../../utils/errors";
import { hasPermission } from "../../utils/permissions";

const NOT_FOUND = "الباركود ده مش متسجل";
const UNAVAILABLE = "الصنف ده مش متاح في المستند ده";

function BarcodeScanInput({ lookup, onFound, disabled = false }) {
  const user = useSessionUser();
  const id = useId();
  const inputRef = useRef(null);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, showSuccess, hideSuccess] = useAutoHideMessage(3000);

  // The answer arrives later: it must reach the NEWEST onFound (the newest lines of the form).
  const onFoundRef = useRef(onFound);
  useEffect(() => {
    onFoundRef.current = onFound;
  });

  if (!hasPermission(user, "products.view")) return null;

  // Keep the cursor in the box with the code selected: the next scan replaces it.
  function keepCodeSelected() {
    inputRef.current?.focus();
    inputRef.current?.select();
  }

  async function scan() {
    const code = text.trim();
    if (!code || loading) return;
    setLoading(true);
    setError("");
    hideSuccess();
    try {
      const data = await lookup(code);
      const result = onFoundRef.current(data);
      if (result === "unavailable") {
        setError(UNAVAILABLE);
        setLoading(false);
        keepCodeSelected();
        return;
      }
      const unitName = data.unit?.name ?? data.product.primaryItemUnit?.name ?? "";
      showSuccess(`${result === "increased" ? "زادت الكمية" : "اتضاف"}: ${data.product.name} — ${unitName}`);
      setText("");
      setLoading(false);
      inputRef.current?.focus();
    } catch (err) {
      setError(isNotFoundError(err) ? NOT_FOUND : getErrorMessage(err));
      setLoading(false);
      keepCodeSelected();
    }
  }

  function handleKeyDown(event) {
    if (event.key !== "Enter") return;
    // Never the form's submit (a scanner always ends with Enter).
    event.preventDefault();
    scan();
  }

  return (
    <div className="mb-3 max-w-md">
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-slate-700">
        مسح باركود
      </label>
      <div className="relative">
        {/* The icon on the left; the box is left-to-right once a code is typed (the Arabic placeholder stays RTL). */}
        <ScanBarcode size={18} className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          id={id}
          ref={inputRef}
          dir={text ? "ltr" : "rtl"}
          autoComplete="off"
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            if (error) setError("");
          }}
          onKeyDown={handleKeyDown}
          readOnly={loading}
          disabled={disabled}
          placeholder="امسح الباركود أو اكتبه واضغط Enter"
          aria-invalid={error ? true : undefined}
          className={`w-full rounded-lg border bg-white py-2 text-sm outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:cursor-not-allowed disabled:bg-slate-100 ${
            text ? "ps-10 pe-3" : "ps-3 pe-10"
          } ${error ? "border-red-600" : "border-slate-300"}`}
        />
      </div>
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
      {!error && success && (
        <p className="mt-1 text-xs text-green-700" role="status">
          {success}
        </p>
      )}
    </div>
  );
}

export default BarcodeScanInput;
