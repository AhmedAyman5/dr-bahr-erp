// The "بيانات السلفة" card of the advance form: التاريخ · الموظف · المبلغ · القسط الشهري · أول شهر خصم · اتصرفت من ·
// ملاحظات + the live plan line ("1,500 على 3 شهور، من نوفمبر 2026"). A saved choice that is no longer in a list
// (a deleted employee / account) shows as "<name> (محذوف)".
import SectionCard from "../../../components/documents/SectionCard";
import Alert from "../../../components/ui/Alert";
import DateInput from "../../../components/ui/DateInput";
import Input from "../../../components/ui/Input";
import MonthInput from "../../../components/ui/MonthInput";
import SearchSelect from "../../../components/ui/SearchSelect";
import Select from "../../../components/ui/Select";
import Textarea from "../../../components/ui/Textarea";
import { accountLabel } from "../../../utils/accounts";
import { withMissing } from "../../../utils/documents";
import { NOTES_MAX, planText } from "../advanceHelpers";

function AdvanceFields({ form, errors, employees, accounts, canListEmployees, canListCash, advance, disabled, onChange, onDateChange }) {
  const employeeOptions = employees.map((item) => ({ value: item.id, label: item.fullName, sub: item.code }));
  const account = withMissing(
    accounts.map((item) => ({ value: item.id, label: accountLabel(item) })),
    form.cashAccountId,
    advance?.cashAccount?.name,
  );
  const plan = planText(form.amount, form.installmentAmount, form.startMonth);

  return (
    <SectionCard title="بيانات السلفة">
      {!canListEmployees && (
        <Alert type="warning" className="mb-4">
          مش مسموح لك تشوف قائمة الموظفين: كلّم المدير
        </Alert>
      )}
      {!canListCash && (
        <Alert type="warning" className="mb-4">
          مش مسموح لك تشوف الخزن والبنوك: كلّم المدير
        </Alert>
      )}
      <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <DateInput label="التاريخ" required value={form.advanceDate} onChange={onDateChange} error={errors.advanceDate} disabled={disabled} />
        <SearchSelect
          label="الموظف"
          required
          value={form.employeeId}
          onChange={(employeeId) => onChange({ employeeId })}
          options={employeeOptions}
          placeholder="ابحث بالاسم أو الكود"
          missingLabel={advance?.employee ? `${advance.employee.fullName} (محذوف)` : undefined}
          error={errors.employeeId}
          disabled={disabled}
        />
        <Input
          label="المبلغ"
          required
          dir="ltr"
          inputMode="decimal"
          value={form.amount}
          onChange={(event) => onChange({ amount: event.target.value })}
          error={errors.amount}
          disabled={disabled}
        />
        <Input
          label="القسط الشهري"
          required
          dir="ltr"
          inputMode="decimal"
          value={form.installmentAmount}
          onChange={(event) => onChange({ installmentAmount: event.target.value })}
          error={errors.installmentAmount}
          disabled={disabled}
        />
        <MonthInput
          label="أول شهر خصم"
          required
          value={form.startMonth}
          onChange={(startMonth) => onChange({ startMonth })}
          error={errors.startMonth}
          disabled={disabled}
        />
        <Select
          label="اتصرفت من"
          required
          value={form.cashAccountId}
          onChange={(event) => onChange({ cashAccountId: event.target.value })}
          options={account.options}
          placeholder="اختار خزنة أو بنك"
          error={errors.cashAccountId}
          selectClassName={account.missing ? "text-slate-400" : ""}
          disabled={disabled}
        />
        <Textarea
          label="ملاحظات"
          rows={2}
          maxLength={NOTES_MAX}
          value={form.notes}
          onChange={(event) => onChange({ notes: event.target.value })}
          error={errors.notes}
          className="sm:col-span-2"
          disabled={disabled}
        />
      </div>
      <p className="mt-4 text-sm font-medium text-slate-700" aria-live="polite">
        {plan || "اكتب المبلغ والقسط علشان تظهر الخطة"}
      </p>
      <p className="mt-1 text-xs text-slate-500">مسير الرواتب بيخصم القسط من مرتب الموظف كل شهر لحد ما السلفة تخلص.</p>
    </SectionCard>
  );
}

export default AdvanceFields;
