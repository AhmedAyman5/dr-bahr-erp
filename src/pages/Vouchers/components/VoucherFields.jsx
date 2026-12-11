// The fields of the voucher form (card "بيانات السند"): تاريخ السند* · الفرع* · الخزنة / البنك* · نوع الطرف* · the
// party* (+ its balance preview) · المبلغ* · رقم الإيصال / التحويل · البيان.
// Only the fields: the state, validation and saving live in VoucherEditor.
// Saved choices that are no longer active show as "<name> (محذوف)" in gray (names from the voucher).
// Week 7: the 4th party «موظف» → «الموظف»* (lists.employees = GET /employees, which has each one's balance:
// SMALL_EDITS_AFTER_WEEK7 edit 2 → the same balance preview as a customer / supplier).
import SectionCard from "../../../components/documents/SectionCard";
import DateInput from "../../../components/ui/DateInput";
import Input from "../../../components/ui/Input";
import RadioCards from "../../../components/ui/RadioCards";
import SearchSelect from "../../../components/ui/SearchSelect";
import Select from "../../../components/ui/Select";
import useSessionUser from "../../../hooks/useSessionUser";
import { accountLabel, accountOption } from "../../../utils/accounts";
import { toPartyOptions, withMissing } from "../../../utils/documents";
import { VOUCHER_PARTY_TYPES } from "../../../utils/labels";
import { isBranchScoped } from "../../../utils/permissions";
import { NOTES_MAX, REFERENCE_MAX, branchCashAccountId, getPartyAccounts } from "../voucherFormHelpers";
import PartyBalancePreview from "./PartyBalancePreview";

// The saved name of a deleted choice: "<name> (محذوف)".
function missingLabel(record) {
  return record ? `${record.name} (محذوف)` : "(محذوف)";
}

// SearchSelect options of «الموظف»: the name, the code under it (found by the code too).
function employeeOptions(employees) {
  return employees.map((employee) => ({
    value: employee.id,
    label: employee.fullName,
    sub: employee.code,
    keywords: employee.code,
  }));
}

function VoucherFields({
  config,
  form,
  errors,
  lists,
  voucher,
  disabled,
  onChange,
  onDateChange,
  onBranchChange,
  onCashChange,
  onPartyTypeChange,
}) {
  // Branch scope (Week 5): lists.branches = his branch only (VoucherForm), shown disabled.
  const branchLocked = isBranchScoped(useSessionUser());
  const branchOptions = withMissing(
    lists.branches.map((branch) => ({ value: branch.id, label: branch.name })),
    form.branchId,
    voucher?.branch?.name,
  );
  const cashOptions = withMissing(
    lists.cashAccounts.map((account) => ({ value: account.id, label: accountLabel(account) })),
    form.cashAccountId,
    voucher?.cashAccount ? accountLabel(voucher.cashAccount) : "",
  );
  const branch = lists.branches.find((item) => item.id === form.branchId);
  const isBranchCash = Boolean(form.cashAccountId) && form.cashAccountId === branchCashAccountId(branch, lists.cashAccounts);

  const partyTypeOptions = VOUCHER_PARTY_TYPES.map((option) => ({ ...option, hint: config.partyHints[option.value] }));
  const accountOptions = getPartyAccounts(lists.accounts, form.cashAccountId).map(accountOption);

  function renderParty() {
    if (form.partyType === "CUSTOMER") {
      const customer = lists.customers.find((item) => item.id === form.customerId);
      return (
        <>
          <SearchSelect
            label="العميل"
            required
            value={form.customerId}
            onChange={(customerId) => onChange({ customerId })}
            options={toPartyOptions(lists.customers)}
            placeholder="ابحث باسم العميل أو الكود"
            missingLabel={missingLabel(voucher?.customer)}
            error={errors.customerId}
            disabled={disabled}
          />
          <PartyBalancePreview party={customer} kind="customer" amount={form.amount} sign={config.partySign.CUSTOMER} />
        </>
      );
    }
    if (form.partyType === "SUPPLIER") {
      const supplier = lists.suppliers.find((item) => item.id === form.supplierId);
      return (
        <>
          <SearchSelect
            label="المورد"
            required
            value={form.supplierId}
            onChange={(supplierId) => onChange({ supplierId })}
            options={toPartyOptions(lists.suppliers)}
            placeholder="ابحث باسم المورد أو الكود"
            missingLabel={missingLabel(voucher?.supplier)}
            error={errors.supplierId}
            disabled={disabled}
          />
          <PartyBalancePreview party={supplier} kind="supplier" amount={form.amount} sign={config.partySign.SUPPLIER} />
        </>
      );
    }
    if (form.partyType === "EMPLOYEE") {
      const employee = lists.employees.find((item) => item.id === form.employeeId);
      return (
        <>
          <SearchSelect
            label="الموظف"
            required
            value={form.employeeId}
            onChange={(employeeId) => onChange({ employeeId })}
            options={employeeOptions(lists.employees)}
            placeholder="ابحث باسم الموظف أو الكود"
            missingLabel={voucher?.employee ? `${voucher.employee.fullName} (محذوف)` : "(محذوف)"}
            error={errors.employeeId}
            disabled={disabled}
          />
          <PartyBalancePreview party={employee} kind="employee" amount={form.amount} sign={config.partySign.EMPLOYEE} />
        </>
      );
    }
    return (
      <SearchSelect
        label="الحساب"
        required
        value={form.accountId}
        onChange={(accountId) => onChange({ accountId })}
        options={accountOptions}
        placeholder="ابحث برقم الحساب أو اسمه"
        missingLabel={voucher?.account ? `${accountLabel(voucher.account)} (محذوف)` : "(محذوف)"}
        error={errors.accountId}
        disabled={disabled}
      />
    );
  }

  return (
    <SectionCard title="بيانات السند">
      <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <DateInput
          label="تاريخ السند"
          required
          value={form.voucherDate}
          onChange={onDateChange}
          error={errors.voucherDate}
          disabled={disabled}
        />
        <Select
          label="الفرع"
          required
          value={form.branchId}
          onChange={(event) => onBranchChange(event.target.value)}
          options={branchOptions.options}
          placeholder="اختر الفرع"
          error={errors.branchId}
          readOnly={disabled || branchLocked}
          selectClassName={branchOptions.missing ? "text-slate-400" : ""}
        />
        <div className="sm:col-span-2">
          <Select
            label="الخزنة / البنك"
            required
            value={form.cashAccountId}
            onChange={(event) => onCashChange(event.target.value)}
            options={cashOptions.options}
            placeholder="اختر الخزنة أو البنك"
            error={errors.cashAccountId}
            readOnly={disabled}
            selectClassName={cashOptions.missing ? "text-slate-400" : ""}
          />
          {isBranchCash && !errors.cashAccountId && <p className="mt-1 text-xs text-slate-500">خزنة الفرع</p>}
        </div>

        <RadioCards
          legend="نوع الطرف"
          name="partyType"
          required
          options={partyTypeOptions}
          value={form.partyType}
          onChange={onPartyTypeChange}
          disabled={disabled}
          className="sm:col-span-2 lg:col-span-4"
          columnsClassName="sm:grid-cols-2 lg:grid-cols-4"
        />

        <div className="flex flex-col gap-3 sm:col-span-2">{renderParty()}</div>
        <div className="grid grid-cols-1 items-start gap-4 sm:col-span-2 sm:grid-cols-2">
          <Input
            label="المبلغ"
            required
            inputMode="decimal"
            dir="ltr"
            placeholder="0.00"
            value={form.amount}
            onChange={(event) => onChange({ amount: event.target.value })}
            error={errors.amount}
            disabled={disabled}
          />
          <Input
            label="رقم الإيصال / التحويل"
            maxLength={REFERENCE_MAX}
            value={form.reference}
            onChange={(event) => onChange({ reference: event.target.value })}
            error={errors.reference}
            disabled={disabled}
          />
          <div className="sm:col-span-2">
            <Input
              label="البيان"
              maxLength={NOTES_MAX}
              placeholder="مثال: دفعة من الحساب"
              value={form.notes}
              onChange={(event) => onChange({ notes: event.target.value })}
              error={errors.notes}
              disabled={disabled}
            />
            {!errors.notes && <p className="mt-1 text-xs text-slate-500">يظهر في بيان القيد بدل اسم الطرف</p>}
          </div>
        </div>
      </div>
    </SectionCard>
  );
}

export default VoucherFields;
