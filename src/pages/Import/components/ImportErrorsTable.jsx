// The row errors of a preview: الصف | العمود | المشكلة (the Arabic text by code + the server's message small, ltr).
// All the rows, scrolling inside (max height).
import DataTable from "../../../components/ui/DataTable";
import { rowErrorText } from "../importTexts";

const COLUMNS = [
  { key: "row", label: "الصف" },
  { key: "column", label: "العمود", render: (error) => (error.column ? <bdi>{error.column}</bdi> : "-") },
  {
    key: "problem",
    label: "المشكلة",
    render: (error) => (
      <div className="max-w-xl whitespace-normal">
        <p>{rowErrorText(error.code)}</p>
        {error.message && (
          <p className="text-xs text-slate-500" dir="ltr">
            <bdi>{error.message}</bdi>
          </p>
        )}
      </div>
    ),
  },
];

function ImportErrorsTable({ errors }) {
  // The server's errors have no id: their place in the list is the row key.
  const rows = errors.map((error, index) => ({ ...error, id: index }));
  return (
    <div className="max-h-96 overflow-y-auto rounded-lg border border-slate-200" data-testid="import-errors">
      <DataTable columns={COLUMNS} rows={rows} />
    </div>
  );
}

export default ImportErrorsTable;
