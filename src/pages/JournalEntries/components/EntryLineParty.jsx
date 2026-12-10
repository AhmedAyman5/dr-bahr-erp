// The field under a manual entry line's account (EntryLinesEditor), by the chosen account:
//   1103 العملاء → "العميل"* · 2101 الموردين → "المورد"* · 1107 سلف وعهد الموظفين → «الموظف»* (Week 7)
//   an EXPENSE account → «العربية» (optional, Week 7) · any other account → nothing.
// options = getLinePartyOptions(lists) (entryForm.js), built once per render of the editor. options.vehicles null =
// no vehicles.view: no Select, a saved vehicle is kept on the line (still sent) and shown as text.
// Usage:
//   <EntryLineParty line={line} accounts={lists.accounts} options={partyOptions} errors={errors[index]}
//     disabled={disabled} onChange={(changes) => updateLine(index, changes)} />
import SearchSelect from "../../../components/ui/SearchSelect";
import { allowsVehicle, needsCustomer, needsEmployee, needsSupplier } from "../entryForm";

function EntryLineParty({ line, accounts, options, errors = {}, disabled, onChange }) {
  // The props every party Select shares: under the account, searchable, its own error.
  function partySelect({ label, field, savedField, list, placeholder, missing, required = true, ...rest }) {
    return (
      <SearchSelect
        className="mt-2"
        label={label}
        required={required}
        value={line[field]}
        onChange={(value) => onChange({ [field]: value, [savedField]: "" })}
        options={list}
        placeholder={placeholder}
        missingLabel={missing}
        error={errors[field]}
        disabled={disabled}
        {...rest}
      />
    );
  }

  if (needsCustomer(line.accountId)) {
    return partySelect({
      label: "العميل",
      field: "customerId",
      savedField: "savedCustomerName",
      list: options.customers,
      placeholder: "ابحث بالاسم أو الكود",
      missing: `${line.savedCustomerName || "عميل"} (محذوف)`,
    });
  }
  if (needsSupplier(line.accountId)) {
    return partySelect({
      label: "المورد",
      field: "supplierId",
      savedField: "savedSupplierName",
      list: options.suppliers,
      placeholder: "ابحث بالاسم أو الكود",
      missing: `${line.savedSupplierName || "مورد"} (محذوف)`,
    });
  }
  if (needsEmployee(line.accountId)) {
    return partySelect({
      label: "الموظف",
      field: "employeeId",
      savedField: "savedEmployeeName",
      list: options.employees,
      placeholder: "ابحث بالاسم أو الكود",
      missing: `${line.savedEmployeeName || "موظف"} (محذوف)`,
    });
  }

  const account = accounts.find((item) => item.id === line.accountId);
  if (!allowsVehicle(account)) return null;
  if (!options.vehicles) {
    return line.vehicleId ? <p className="mt-2 text-xs text-slate-500">العربية: {line.savedVehicleName || "-"}</p> : null;
  }
  return partySelect({
    label: "العربية",
    field: "vehicleId",
    savedField: "savedVehicleName",
    list: options.vehicles,
    placeholder: "اختياري: ابحث برقم اللوحة",
    missing: `${line.savedVehicleName || "عربية"} (محذوفة)`,
    required: false,
    emptyLabel: "بدون عربية",
  });
}

export default EntryLineParty;
