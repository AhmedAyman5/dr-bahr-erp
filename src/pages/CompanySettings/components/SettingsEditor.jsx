// The company settings form (a full page, not a modal): بيانات الشركة · الشعار · الضرائب والفواتير · إعدادات الرواتب
// (Week 11) + a sticky حفظ bar.
// Rendered by CompanySettings once GET /settings answered, so the form starts from the saved row.
// حفظ sends ONLY the changed fields (an emptied optional field → null); after a save the saved row is the new
// starting point (no unsaved changes), the shared cache (services/companySettings) is updated and "آخر تعديل" follows.
// "بواسطة <username>" (only with audit.view): lastChangedBy = the newest audit line's username ("" = not shown);
// after a save it becomes savedBy (the session user: we just saved it, no extra request).
import { useState } from "react";
import { Save } from "lucide-react";
import SectionCard from "../../../components/documents/SectionCard";
import Alert from "../../../components/ui/Alert";
import Button from "../../../components/ui/Button";
import Input from "../../../components/ui/Input";
import Textarea from "../../../components/ui/Textarea";
import UnsavedChangesDialog from "../../../components/ui/UnsavedChangesDialog";
import useAutoHideMessage from "../../../hooks/useAutoHideMessage";
import useUnsavedChanges from "../../../hooks/useUnsavedChanges";
import { setCompanySettingsCache } from "../../../services/companySettings";
import { getErrorMessage } from "../../../utils/errors";
import { formatDateTime } from "../../../utils/format";
import { updateSettings } from "../companySettingsApi";
import { MAX_LENGTHS, SERVER_FIELD_ERRORS, getChangedFields, getInitialForm, validateForm } from "../settingsForm";
import LogoField from "./LogoField";

const FORM_ID = "company-settings-form";
const CHECK_FIELDS = "راجع الحقول المحددة باللون الأحمر";
const GRID = "grid grid-cols-1 gap-4 sm:grid-cols-2";
// Week 9 (FRONTEND_WEEK9_READ_FIRST 0.4): the default rate of a NEW product (the server never reads it).
const TAX_HINT = "بتتحط تلقائي في الصنف الجديد، وكل صنف له نسبته";
// Week 11 (FRONTEND_WEEK11_READ_FIRST 0.2): the 3 numbers of the payroll formula, with what each one does.
const PAYROLL_INPUTS = [
  { name: "payrollDayDivisor", label: "عدد أيام الشهر في حساب المرتب", hint: "أجر اليوم = (الأساسي + البدل) ÷ العدد ده، حتى لو الشهر 31 يوم" },
  { name: "workHoursPerDay", label: "ساعات العمل في اليوم", hint: "أجر الساعة = أجر اليوم ÷ العدد ده" },
  { name: "overtimeMultiplier", label: "معامل الساعة الإضافية", hint: "الساعة الإضافية = أجر الساعة × المعامل ده" },
];

function SettingsEditor({ settings: loadedSettings, lastChangedBy = "", savedBy = "" }) {
  const [settings, setSettings] = useState(loadedSettings); // the saved row
  const [changedBy, setChangedBy] = useState(lastChangedBy);
  const [savedForm, setSavedForm] = useState(() => getInitialForm(loadedSettings));
  const [form, setForm] = useState(savedForm);
  const [errors, setErrors] = useState({});
  const [topError, setTopError] = useState("");
  const [saving, setSaving] = useState(false);
  const [successMessage, showSuccess, hideSuccess] = useAutoHideMessage();

  const changedFields = getChangedFields(form, savedForm);
  const dirty = changedFields.length > 0;
  const guard = useUnsavedChanges(dirty);

  function change(changes) {
    setForm({ ...form, ...changes });
    const cleared = { ...errors };
    for (const key of Object.keys(changes)) delete cleared[key];
    setErrors(cleared);
  }

  // Shared props of a text input: value, change, error and the backend's maximum length.
  function fieldProps(name) {
    return {
      name,
      value: form[name],
      onChange: (event) => change({ [name]: event.target.value }),
      error: errors[name],
      maxLength: MAX_LENGTHS[name],
      disabled: saving,
    };
  }

  function handleSaveError(err) {
    const { code, field } = err.response?.data || {};
    const fieldText = SERVER_FIELD_ERRORS[`${code}:${field}`];
    if (fieldText) {
      setErrors({ ...errors, [field]: fieldText });
      setTopError(CHECK_FIELDS);
      return;
    }
    setTopError(getErrorMessage(err));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setTopError("");
    hideSuccess();
    const clientErrors = validateForm(form);
    setErrors(clientErrors);
    if (Object.keys(clientErrors).length > 0) {
      setTopError(CHECK_FIELDS);
      return;
    }
    if (!dirty) return;

    setSaving(true);
    try {
      const saved = await updateSettings(form, changedFields);
      const nextForm = getInitialForm(saved);
      setCompanySettingsCache(saved);
      setSettings(saved);
      setChangedBy(savedBy);
      setSavedForm(nextForm);
      setForm(nextForm);
      showSuccess("تم حفظ إعدادات الشركة");
    } catch (err) {
      handleSaveError(err);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form id={FORM_ID} onSubmit={handleSubmit} noValidate>
      {settings.updatedAt && (
        <p className="-mt-4 mb-4 text-xs text-slate-500">
          آخر تعديل: {formatDateTime(settings.updatedAt)}
          {changedBy && (
            <>
              {" "}
              بواسطة <bdi dir="ltr">{changedBy}</bdi>
            </>
          )}
        </p>
      )}
      {successMessage && (
        <Alert type="success" className="mb-4" onClose={hideSuccess}>
          {successMessage}
        </Alert>
      )}
      {topError && (
        <Alert type="error" className="mb-4">
          {topError}
        </Alert>
      )}

      <SectionCard title="بيانات الشركة">
        <div className={GRID}>
          <Input label="اسم الشركة" required autoFocus {...fieldProps("companyName")} />
          <Input label="الاسم بالإنجليزي" dir="ltr" {...fieldProps("companyNameEn")} />
          <Input label="العنوان" className="sm:col-span-2" {...fieldProps("address")} />
          <Input label="الهاتف" dir="ltr" inputMode="tel" {...fieldProps("phone")} />
          <Input label="البريد الإلكتروني" dir="ltr" type="email" {...fieldProps("email")} />
        </div>
      </SectionCard>

      <SectionCard title="الشعار">
        <LogoField
          value={form.logo}
          error={errors.logo}
          disabled={saving}
          onChange={(logo) => change({ logo })}
          onError={(message) => setErrors({ ...errors, logo: message })}
        />
      </SectionCard>

      <SectionCard title="الضرائب والفواتير">
        <div className={GRID}>
          <Input label="الرقم الضريبي" dir="ltr" {...fieldProps("taxNumber")} />
          <Input label="السجل التجاري" dir="ltr" {...fieldProps("commercialRecord")} />
          <div>
            <Input label="الضريبة الافتراضية للصنف الجديد %" required dir="ltr" inputMode="decimal" {...fieldProps("defaultTaxPercent")} />
            {!errors.defaultTaxPercent && <p className="mt-1 text-xs text-slate-500">{TAX_HINT}</p>}
          </div>
          <Input label="كود النشاط (المصلحة)" dir="ltr" {...fieldProps("etaActivityCode")} />
          <div className="sm:col-span-2">
            <Textarea label="تذييل الفاتورة" rows={3} {...fieldProps("invoiceFooter")} />
            <p className="mt-1 text-xs text-slate-500" dir="ltr">
              {form.invoiceFooter.length} / {MAX_LENGTHS.invoiceFooter}
            </p>
          </div>
        </div>
      </SectionCard>

      <SectionCard title="إعدادات الرواتب">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {PAYROLL_INPUTS.map((input) => (
            <div key={input.name}>
              <Input label={input.label} required dir="ltr" inputMode="decimal" {...fieldProps(input.name)} />
              {!errors[input.name] && <p className="mt-1 text-xs text-slate-500">{input.hint}</p>}
            </div>
          ))}
        </div>
        <p className="mt-3 text-xs text-slate-500">مسير الرواتب اللي اتعمل قبل التغيير مش بيتغيّر لوحده: لازم يتحسب تاني.</p>
      </SectionCard>

      {/* The sticky save bar of the full-page forms (FormSaveBar's look, without its branch check / إلغاء). */}
      <div className="sticky -bottom-4 z-10 -mx-4 -mb-4 mt-6 border-t border-surface-border bg-surface px-4 py-3 lg:-bottom-6 lg:-mx-6 lg:-mb-6 lg:px-6">
        <span title={dirty ? undefined : "لا توجد تغييرات للحفظ"} className="inline-block">
          <Button type="submit" loading={saving} disabled={!dirty}>
            <Save size={16} />
            حفظ
          </Button>
        </span>
      </div>

      <UnsavedChangesDialog guard={guard} />
    </form>
  );
}

export default SettingsEditor;
