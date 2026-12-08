// الشعار of the company settings form: a preview (or a gray "لا يوجد شعار" box), "اختيار صورة" and "إزالة الشعار".
// The chosen file is checked BEFORE it is read (PNG / JPEG, ≤ 512000 bytes: ../settingsForm getLogoFileError), then
// read as a data URL ("data:image/png;base64,…": the value sent as "logo"). Nothing is sent until حفظ.
//
// Usage: <LogoField value={form.logo} error={errors.logo} disabled={saving}
//          onChange={(logo) => change({ logo })} onError={(message) => setErrors({ ...errors, logo: message })} />
// value "" = no logo; onChange("") removes it (sent as null).
import { useId, useRef } from "react";
import { ImageUp, Trash2 } from "lucide-react";
import Button from "../../../components/ui/Button";
import { getLogoFileError, LOGO_TYPES } from "../settingsForm";

function LogoField({ value, error, disabled, onChange, onError }) {
  const inputRef = useRef(null);
  const hintId = useId();

  function handleFile(event) {
    const file = event.target.files?.[0];
    // The same file can be chosen again later (e.g. after "إزالة الشعار").
    event.target.value = "";
    if (!file) return;

    const fileError = getLogoFileError(file);
    if (fileError) {
      onError(fileError);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => onChange(String(reader.result));
    reader.readAsDataURL(file);
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-4">
        {value ? (
          <img src={value} alt="شعار الشركة" className="max-h-24 max-w-64 rounded-lg border border-slate-200 object-contain p-1" />
        ) : (
          <div className="flex h-24 w-48 items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 text-sm text-slate-500">
            لا يوجد شعار
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => inputRef.current?.click()} disabled={disabled} aria-describedby={hintId}>
            <ImageUp size={16} />
            اختيار صورة
          </Button>
          {value && (
            <Button variant="danger-ghost" onClick={() => onChange("")} disabled={disabled}>
              <Trash2 size={16} />
              إزالة الشعار
            </Button>
          )}
        </div>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept={LOGO_TYPES.join(",")}
        onChange={handleFile}
        className="hidden"
        aria-label="اختيار صورة الشعار"
      />
      <p id={hintId} className={`mt-2 text-xs ${error ? "text-red-600" : "text-slate-500"}`}>
        {error || "صورة PNG أو JPEG حجمها أقل من 500 كيلوبايت"}
      </p>
    </div>
  );
}

export default LogoField;
