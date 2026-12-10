// The fields of the vehicle expense form (only the fields: the state and saving live in VehicleExpenseEditor).
// Card «بيانات المصروف»: العربية* · التاريخ* · نوع المصروف* · المبلغ* · then the type's own fields
// (expenseForm.typeFields: FUEL اللترات* + قراية العداد*; MAINTENANCE قراية العداد + الصيانة الجاية عند / بتاريخ;
// the others قراية العداد). Card «الدفع»: ExpensePaymentCard. Saved choices no longer active → "<name> (محذوف)".
import SectionCard from "../../../components/documents/SectionCard";
import DateInput from "../../../components/ui/DateInput";
import Input from "../../../components/ui/Input";
import SearchSelect from "../../../components/ui/SearchSelect";
import Select from "../../../components/ui/Select";
import { formatNumber } from "../../../utils/format";
import { VEHICLE_EXPENSE_TYPES } from "../../../utils/labels";
import { typeFields, vehicleOptions } from "../expenseForm";
import ExpensePaymentCard from "./ExpensePaymentCard";

function VehicleExpenseFields({ form, errors, lists, expense, vehicle, drivers, disabled, onChange, onVehicleChange, onDateChange }) {
  const fields = typeFields(form.type);
  const savedVehicle = expense?.vehicle ? `${expense.vehicle.plateNumber} — ${expense.vehicle.name} (محذوف)` : "(محذوف)";
  const odometerHint = vehicle ? `العداد الحالي للعربية: ${formatNumber(vehicle.currentOdometer)} كم` : "";

  return (
    <>
      <SectionCard title="بيانات المصروف">
        <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2">
            <SearchSelect
              label="العربية"
              required
              value={form.vehicleId}
              onChange={onVehicleChange}
              options={vehicleOptions(lists.vehicles)}
              placeholder="ابحث برقم اللوحة أو الاسم"
              missingLabel={savedVehicle}
              error={errors.vehicleId}
              disabled={disabled}
            />
            {vehicle && !errors.vehicleId && (
              <p className="mt-1 text-xs text-slate-500">
                {vehicle.branch?.name ?? ""}
                {vehicle.driver ? ` · السواق: ${vehicle.driver.fullName}` : " · بدون سواق"}
              </p>
            )}
          </div>
          <DateInput
            label="التاريخ"
            required
            value={form.expenseDate}
            onChange={onDateChange("expenseDate")}
            error={errors.expenseDate}
            disabled={disabled}
          />
          <Select
            label="نوع المصروف"
            required
            value={form.type}
            onChange={(event) => onChange({ type: event.target.value })}
            options={VEHICLE_EXPENSE_TYPES}
            placeholder="اختر النوع"
            error={errors.type}
            readOnly={disabled}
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
          {fields.liters && (
            <Input
              label="اللترات"
              required
              inputMode="decimal"
              dir="ltr"
              value={form.liters}
              onChange={(event) => onChange({ liters: event.target.value })}
              error={errors.liters}
              disabled={disabled}
            />
          )}
          {fields.odometer && (
            <div>
              <Input
                label="قراية العداد (كم)"
                required={fields.odometer === "required"}
                inputMode="numeric"
                dir="ltr"
                value={form.odometer}
                onChange={(event) => onChange({ odometer: event.target.value })}
                error={errors.odometer}
                disabled={disabled}
              />
              {odometerHint && !errors.odometer && <p className="mt-1 text-xs text-slate-500">{odometerHint}</p>}
            </div>
          )}
          {fields.nextServiceKm && (
            <div>
              <Input
                label="الصيانة الجاية عند (كم)"
                inputMode="numeric"
                dir="ltr"
                value={form.nextServiceKm}
                onChange={(event) => onChange({ nextServiceKm: event.target.value })}
                error={errors.nextServiceKm}
                disabled={disabled}
              />
              {!errors.nextServiceKm && <p className="mt-1 text-xs text-slate-500">لو كتبتها، اكتب قراية العداد كمان</p>}
            </div>
          )}
          {fields.nextServiceDate && (
            <DateInput
              label="الصيانة الجاية بتاريخ"
              value={form.nextServiceDate}
              onChange={onDateChange("nextServiceDate")}
              error={errors.nextServiceDate}
              disabled={disabled}
            />
          )}
        </div>
        {!form.type && <p className="mt-3 text-xs text-slate-500">اختار نوع المصروف: الخانات اللي بعده بتتغيّر حسب النوع.</p>}
      </SectionCard>

      <ExpensePaymentCard
        form={form}
        errors={errors}
        lists={lists}
        expense={expense}
        vehicle={vehicle}
        drivers={drivers}
        disabled={disabled}
        onChange={onChange}
      />
    </>
  );
}

export default VehicleExpenseFields;
