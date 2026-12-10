// Card «الدفع» of the vehicle expense form: «طريقة الدفع» (RadioCards مدفوع / آجل على مورد) → «اتدفع من» (the cash
// boxes, the bank and the vans' custody: GET /accounts/cash) OR «آجل على مورد (الورشة)» (GET /supplier); then
// السواق (the vehicle's branch employees, pre-filled with its driver) · رقم الإيصال · ملاحظات.
// A list the user may not load (lists.cashAccounts / suppliers null; drivers null) → the field read only + why.
// Paid from the CHOSEN vehicle's custody → "هيتخصم من عهدة العربية" (gray); from another van's custody → amber.
import SectionCard from "../../../components/documents/SectionCard";
import Input from "../../../components/ui/Input";
import RadioCards from "../../../components/ui/RadioCards";
import SearchSelect from "../../../components/ui/SearchSelect";
import Select from "../../../components/ui/Select";
import { accountLabel, isVehicleCustody } from "../../../utils/accounts";
import { toPartyOptions, withMissing } from "../../../utils/documents";
import { NOTES_MAX, PAYMENT_OPTIONS, REFERENCE_MAX } from "../expenseForm";

const HINT = "mt-1 text-xs text-slate-500";

// What paying from this cash account means for the van (null = nothing to say).
function custodyHint(cashAccount, vehicle) {
  if (!cashAccount) return null;
  if (vehicle && cashAccount.id === vehicle.custodyAccountId) {
    return { tone: "gray", text: "هيتخصم من عهدة العربية: السواق دفع من الفلوس اللي معاه" };
  }
  if (isVehicleCustody(cashAccount)) return { tone: "amber", text: "دي عهدة عربية تانية غير العربية المختارة" };
  return null;
}

function CashField({ form, errors, lists, expense, vehicle, disabled, onChange }) {
  if (!lists.cashAccounts) {
    const saved = expense?.cashAccount ? accountLabel(expense.cashAccount) : "-";
    return (
      <div>
        <Input label="اتدفع من" value={saved} readOnly />
        <p className={HINT}>دورك مالوش صلاحية تشوف الخزن والبنوك</p>
      </div>
    );
  }
  const options = withMissing(
    lists.cashAccounts.map((account) => ({ value: account.id, label: accountLabel(account) })),
    form.cashAccountId,
    expense?.cashAccount ? accountLabel(expense.cashAccount) : "",
  );
  const hint = custodyHint(
    lists.cashAccounts.find((account) => account.id === form.cashAccountId),
    vehicle,
  );
  return (
    <div>
      <Select
        label="اتدفع من"
        required
        value={form.cashAccountId}
        onChange={(event) => onChange({ cashAccountId: event.target.value })}
        options={options.options}
        placeholder="اختر الخزنة أو البنك أو العهدة"
        error={errors.cashAccountId}
        readOnly={disabled}
        selectClassName={options.missing ? "text-slate-400" : ""}
      />
      {hint && !errors.cashAccountId && (
        <p className={hint.tone === "amber" ? "mt-1 text-xs font-medium text-amber-700" : HINT}>{hint.text}</p>
      )}
    </div>
  );
}

function SupplierField({ form, errors, lists, expense, disabled, onChange }) {
  if (!lists.suppliers) {
    return (
      <div>
        <Input label="آجل على مورد (الورشة)" value={expense?.supplier?.name ?? "-"} readOnly />
        <p className={HINT}>دورك مالوش صلاحية تشوف الموردين</p>
      </div>
    );
  }
  return (
    <div>
      <SearchSelect
        label="آجل على مورد (الورشة)"
        required
        value={form.supplierId}
        onChange={(supplierId) => onChange({ supplierId })}
        options={toPartyOptions(lists.suppliers)}
        placeholder="ابحث باسم المورد أو الكود"
        missingLabel={expense?.supplier ? `${expense.supplier.name} (محذوف)` : "(محذوف)"}
        error={errors.supplierId}
        disabled={disabled}
      />
      {!errors.supplierId && <p className={HINT}>المبلغ بيزيد رصيد المورد: تدفعهوله بعدين بسند صرف</p>}
    </div>
  );
}

function DriverField({ form, errors, expense, vehicle, drivers, disabled, onChange }) {
  if (!drivers) {
    const name = expense?.driver?.fullName ?? vehicle?.driver?.fullName ?? "-";
    return (
      <div>
        <Input label="السواق" value={name} readOnly />
        <p className={HINT}>سواق العربية (دورك مالوش صلاحية تشوف الموظفين)</p>
      </div>
    );
  }
  const savedName = expense?.driver?.fullName ?? vehicle?.driver?.fullName ?? "";
  const options = drivers.loading
    ? { options: form.driverId ? [{ value: form.driverId, label: savedName || "-" }] : [], missing: false }
    : withMissing(
        (drivers.data ?? []).map((employee) => ({ value: employee.id, label: `${employee.fullName} — ${employee.code}` })),
        form.driverId,
        savedName,
      );
  return (
    <div>
      <Select
        label="السواق"
        value={form.driverId}
        onChange={(event) => onChange({ driverId: event.target.value })}
        options={options.options}
        placeholder="بدون سواق"
        error={errors.driverId}
        readOnly={disabled || !form.vehicleId || drivers.loading}
        selectClassName={options.missing ? "text-slate-400" : ""}
      />
      {!errors.driverId && (
        <p className={HINT}>{drivers.error || (form.vehicleId ? "سواق العربية، وتقدر تغيّره" : "اختار العربية الأول")}</p>
      )}
    </div>
  );
}

function ExpensePaymentCard(props) {
  const { form, errors, disabled, onChange } = props;
  return (
    <SectionCard title="الدفع">
      <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <RadioCards
          legend="طريقة الدفع"
          name="payment"
          required
          options={PAYMENT_OPTIONS}
          value={form.payment}
          onChange={(payment) => onChange({ payment })}
          disabled={disabled}
          className="sm:col-span-2"
        />
        <div className="sm:col-span-2">
          {form.payment === "CREDIT" ? <SupplierField {...props} /> : <CashField {...props} />}
        </div>
        <DriverField {...props} />
        <Input
          label="رقم الإيصال"
          maxLength={REFERENCE_MAX}
          value={form.reference}
          onChange={(event) => onChange({ reference: event.target.value })}
          error={errors.reference}
          disabled={disabled}
        />
        <Input
          label="ملاحظات"
          maxLength={NOTES_MAX}
          value={form.notes}
          onChange={(event) => onChange({ notes: event.target.value })}
          error={errors.notes}
          disabled={disabled}
          className="sm:col-span-2"
        />
      </div>
    </SectionCard>
  );
}

export default ExpensePaymentCard;
