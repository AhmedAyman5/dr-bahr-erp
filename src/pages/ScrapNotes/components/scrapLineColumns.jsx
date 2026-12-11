// The two extra columns of the scrap note lines (LinesTable extraColumns): «السبب»* (a fixed list) and «المورد
// المسؤول» (optional, a SearchSelect; only when the user may list the suppliers: suppliers.view). Each render gets
// (line, index, update) from LinesTable; update(changes) merges into the line.
// LinesTable adds rows with newLine() (no reason / supplierId): read them as `?? ""`.
import SearchSelect from "../../../components/ui/SearchSelect";
import Select from "../../../components/ui/Select";
import { toPartyOptions } from "../../../utils/documents";
import { SCRAP_REASONS } from "../../../utils/labels";

// lineErrors = the form's errors per row; suppliers = GET /supplier or null (no suppliers.view → no column);
// note = the saved note (edit: a deleted supplier keeps its name, "(محذوف)").
export function getScrapLineColumns({ lineErrors, suppliers, note, disabled }) {
  const reasonColumn = {
    key: "reason",
    label: "السبب",
    render: (line, index, update) => (
      <Select
        aria-label={`السبب — البند ${index + 1}`}
        value={line.reason ?? ""}
        onChange={(event) => update({ reason: event.target.value })}
        options={SCRAP_REASONS}
        placeholder="اختر السبب"
        error={lineErrors[index]?.reason}
        readOnly={disabled}
        className="w-36"
      />
    ),
  };
  if (!suppliers) return [reasonColumn];

  const supplierOptions = toPartyOptions(suppliers);
  const supplierColumn = {
    key: "supplierId",
    label: "المورد المسؤول",
    render: (line, index, update) => {
      const saved = note?.lines?.find((item) => item.supplierId && item.supplierId === line.supplierId);
      return (
        <SearchSelect
          aria-label={`المورد المسؤول — البند ${index + 1}`}
          value={line.supplierId ?? ""}
          onChange={(supplierId) => update({ supplierId })}
          options={supplierOptions}
          emptyLabel="من غير مورد"
          placeholder="اختياري"
          missingLabel={saved?.supplier ? `${saved.supplier.name} (محذوف)` : "(محذوف)"}
          error={lineErrors[index]?.supplierId}
          disabled={disabled}
          className="w-48"
        />
      );
    },
  };
  return [reasonColumn, supplierColumn];
}
