// The fields of the cash transfer form (card "بيانات التحويل"): التاريخ* · الفرع* · من* · إلى* · المبلغ* · رسوم بنكية ·
// رقم العملية · ملاحظات, then the live preview (components/TransferPreview). Only the fields: the state, validation and
// saving live in CashTransferEditor.
// «من» / «إلى» = GET /accounts/cash without the vehicles' custodies; «إلى» never lists the chosen «من». A saved
// choice that is no longer active shows as "<name> (محذوف)" in gray (names from the transfer).
import SectionCard from "../../../components/documents/SectionCard";
import Alert from "../../../components/ui/Alert";
import DateInput from "../../../components/ui/DateInput";
import Input from "../../../components/ui/Input";
import Select from "../../../components/ui/Select";
import Textarea from "../../../components/ui/Textarea";
import useSessionUser from "../../../hooks/useSessionUser";
import { accountLabel } from "../../../utils/accounts";
import { withMissing } from "../../../utils/documents";
import { isBranchScoped } from "../../../utils/permissions";
import { NOTES_MAX, REFERENCE_MAX, getTransferPreview } from "../cashTransferHelpers";
import TransferPreview from "./TransferPreview";

function accountOptions(accounts, value, savedAccount) {
  return withMissing(
    accounts.map((account) => ({ value: account.id, label: accountLabel(account) })),
    value,
    savedAccount ? accountLabel(savedAccount) : "",
  );
}

// accounts = the transfer accounts (no custodies); canListCash false → no list (a note says why).
function CashTransferFields({ form, errors, branches, accounts, canListCash, transfer, disabled, onChange, onDateChange }) {
  // Branch scope (Week 5): branches = his branch only (CashTransferForm), shown disabled.
  const branchLocked = isBranchScoped(useSessionUser());
  const branchOptions = withMissing(
    branches.map((branch) => ({ value: branch.id, label: branch.name })),
    form.branchId,
    transfer?.branch?.name,
  );
  const fromOptions = accountOptions(accounts, form.fromAccountId, transfer?.fromAccount);
  const toOptions = accountOptions(
    accounts.filter((account) => account.id !== form.fromAccountId),
    form.toAccountId,
    transfer?.toAccount,
  );
  const preview = getTransferPreview(form, accounts);

  return (
    <SectionCard title="بيانات التحويل">
      {!canListCash && (
        <Alert type="warning" className="mb-4">
          مش مسموحلك تشوف قايمة الخزن والبنوك، فمش هتقدر تختار «من» و«إلى». اطلب الصلاحية من مدير النظام.
        </Alert>
      )}
      <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <DateInput
          label="التاريخ"
          required
          value={form.transferDate}
          onChange={onDateChange}
          error={errors.transferDate}
          disabled={disabled}
        />
        <Select
          label="الفرع"
          required
          value={form.branchId}
          onChange={(event) => onChange({ branchId: event.target.value })}
          options={branchOptions.options}
          placeholder="اختر الفرع"
          error={errors.branchId}
          readOnly={disabled || branchLocked}
          selectClassName={branchOptions.missing ? "text-slate-400" : ""}
        />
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
        <div>
          <Input
            label="رسوم بنكية"
            inputMode="decimal"
            dir="ltr"
            placeholder="0.00"
            value={form.feeAmount}
            onChange={(event) => onChange({ feeAmount: event.target.value })}
            error={errors.feeAmount}
            disabled={disabled}
          />
          {!errors.feeAmount && <p className="mt-1 text-xs text-slate-500">لو البنك خصم رسوم على العملية</p>}
        </div>

        <Select
          label="من"
          required
          value={form.fromAccountId}
          onChange={(event) => onChange({ fromAccountId: event.target.value })}
          options={fromOptions.options}
          placeholder="اختر الخزنة أو البنك اللي الفلوس هتخرج منه"
          error={errors.fromAccountId}
          readOnly={disabled || !canListCash}
          selectClassName={fromOptions.missing ? "text-slate-400" : ""}
          className="sm:col-span-2"
        />
        <Select
          label="إلى"
          required
          value={form.toAccountId}
          onChange={(event) => onChange({ toAccountId: event.target.value })}
          options={toOptions.options}
          placeholder="اختر الخزنة أو البنك اللي الفلوس هتدخله"
          error={errors.toAccountId}
          readOnly={disabled || !canListCash}
          selectClassName={toOptions.missing ? "text-slate-400" : ""}
          className="sm:col-span-2"
        />

        <Input
          label="رقم العملية"
          maxLength={REFERENCE_MAX}
          placeholder="رقم إيصال البنك أو الشيك"
          value={form.reference}
          onChange={(event) => onChange({ reference: event.target.value })}
          error={errors.reference}
          disabled={disabled}
          className="sm:col-span-2"
        />
        <Textarea
          label="ملاحظات"
          rows={2}
          maxLength={NOTES_MAX}
          value={form.notes}
          onChange={(event) => onChange({ notes: event.target.value })}
          error={errors.notes}
          disabled={disabled}
          className="sm:col-span-2"
        />
      </div>

      <TransferPreview preview={preview} />
    </SectionCard>
  );
}

export default CashTransferFields;
