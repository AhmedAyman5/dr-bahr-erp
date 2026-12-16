// The count sheet of a DRAFT (شاشة الجرد): one row per line, in the server's order (product code).
//   # · الصنف · الكمية في البرنامج (وقت فتح الجرد) · الكمية الفعلية (typed, in pieces) + "مطابق" · الفرق المبدئي
// The page owns the typed counts; this table shows them, the row errors and the sticky "حفظ العد" bar.
// Keyboard (like a spreadsheet): Enter in a quantity → the next VISIBLE row's input (text selected; the last row →
// the "حفظ العد" button), Shift+Enter → the previous one. Enter never saves: only the button does.
// Hundreds of lines are fine: no pagination, a dense table, search + filter on the client.
//
// Props: lines, counts ({ [lineId]: text }), onChangeCount(lineId, text), primaryUnits (Map productId → unit name),
//   dirtyCount, invalid (a row has a bad value), saving, onSave(), serverError ({ lineId, message } | null).
// readOnly (no stock-counts.create, Week 5): the saved counts as text ("-" = not counted), no "مطابق", no save bar.
import { useRef, useState } from "react";
import { Save } from "lucide-react";
import SectionCard from "../../../components/documents/SectionCard";
import Button from "../../../components/ui/Button";
import DataTable from "../../../components/ui/DataTable";
import EmptyState from "../../../components/ui/EmptyState";
import StackedCell from "../../../components/ui/StackedCell";
import { formatCount, formatNumber, formatQuantity } from "../../../utils/format";
import { DRAFT_FILTERS, filterLines, isLineDirty, previewDifference, validateCount } from "../countForm";
import DifferenceText from "./DifferenceText";
import SheetToolbar from "./SheetToolbar";

function HeaderWithHint({ label, hint }) {
  return (
    <span className="block">
      {label}
      <span className="block text-xs font-normal text-slate-500">{hint}</span>
    </span>
  );
}

function CountSheet({
  lines,
  counts,
  onChangeCount,
  primaryUnits,
  dirtyCount,
  invalid,
  saving,
  onSave,
  serverError,
  readOnly = false,
}) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("");
  const formRef = useRef(null);
  const rows = filterLines(lines, search, filter, false).map(({ line, index }) => ({ id: line.id, line, index }));

  function unitName(line) {
    return primaryUnits.get(line.productId) ?? "";
  }

  // Enter / Shift+Enter move between the visible rows' inputs (DOM order = the rows on screen).
  function handleInputKeyDown(event) {
    if (event.key !== "Enter") return;
    event.preventDefault();
    const inputs = [...formRef.current.querySelectorAll("input[data-count-input]")];
    const index = inputs.indexOf(event.currentTarget);
    const target = event.shiftKey ? inputs[index - 1] : inputs[index + 1];
    if (target) {
      target.focus();
      target.select();
    } else if (!event.shiftKey) {
      formRef.current.querySelector("button[type=submit]")?.focus();
    }
  }

  function renderInput({ line }) {
    const text = counts[line.id] ?? "";
    if (readOnly) {
      return text === "" ? <span className="text-slate-400">-</span> : <span dir="ltr">{formatQuantity(text)}</span>;
    }
    const error = validateCount(text) || (serverError?.lineId === line.id ? serverError.message : "");
    const name = line.product?.name ?? "";
    return (
      <div className="w-32">
        <input
          type="text"
          inputMode="decimal"
          dir="ltr"
          value={text}
          onChange={(event) => onChangeCount(line.id, event.target.value)}
          onKeyDown={handleInputKeyDown}
          data-count-input
          disabled={saving}
          aria-label={`الكمية الفعلية — ${name}`}
          aria-invalid={Boolean(error)}
          className={`w-full rounded-lg border px-2 py-1.5 text-sm outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20 ${
            error ? "border-red-600" : isLineDirty(line, text) ? "border-amber-400 bg-amber-50" : "border-slate-300 bg-white"
          }`}
        />
        {error ? (
          <p className="mt-1 text-xs whitespace-normal text-red-600">{error}</p>
        ) : (
          <button
            type="button"
            onClick={() => onChangeCount(line.id, String(Number(line.systemQuantity)))}
            disabled={saving}
            className="mt-0.5 rounded text-xs text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-primary/40"
            aria-label={`مطابق — ${name}`}
          >
            مطابق
          </button>
        )}
      </div>
    );
  }

  const columns = [
    { key: "number", label: "#", render: (row) => formatNumber(row.index + 1) },
    {
      key: "product",
      label: "الصنف",
      render: ({ line }) => (
        <StackedCell
          main={<span className="block max-w-64 whitespace-normal">{line.product?.name ?? "-"}</span>}
          sub={<span dir="ltr">{line.product?.code}</span>}
        />
      ),
    },
    {
      key: "systemQuantity",
      label: <HeaderWithHint label="الكمية في البرنامج" hint="وقت فتح الجرد" />,
      render: ({ line }) => (
        <span className="whitespace-nowrap">
          <span dir="ltr">{formatQuantity(line.systemQuantity)}</span> {unitName(line)}
        </span>
      ),
    },
    { key: "counted", label: "الكمية الفعلية", render: renderInput },
    {
      key: "difference",
      label: <HeaderWithHint label="الفرق المبدئي" hint="الفرق النهائي يُحسب عند الترحيل مقارنة بالرصيد وقتها" />,
      render: ({ line }) => <DifferenceText value={previewDifference(line, counts[line.id])} />,
    },
  ];

  function handleSubmit(event) {
    event.preventDefault();
    if (dirtyCount > 0 && !invalid && !saving) onSave();
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} noValidate>
      <SectionCard title="ورقة الجرد">
        <SheetToolbar
          search={search}
          onSearchChange={setSearch}
          filter={filter}
          onFilterChange={setFilter}
          filters={DRAFT_FILTERS}
          shown={rows.length}
          total={lines.length}
          hint={readOnly ? undefined : "اضغط إدخال للانتقال إلى الصنف التالي"}
        />
        {rows.length === 0 ? (
          <EmptyState message="لا توجد أصناف تطابق البحث" />
        ) : (
          <DataTable
            dense
            columns={columns}
            rows={rows}
            rowClassName={(row) => `align-top ${serverError?.lineId === row.line.id ? "bg-red-50" : ""}`}
          />
        )}
      </SectionCard>

      {/* The sticky save bar (like FormSaveBar): touches the screen's bottom edge while the sheet scrolls. */}
      {!readOnly && (
        <div className="sticky -bottom-4 z-10 -mx-4 -mb-4 mt-6 flex flex-wrap items-center gap-3 border-t border-surface-border bg-surface px-4 py-3 lg:-bottom-6 lg:-mx-6 lg:-mb-6 lg:px-6">
          <Button type="submit" loading={saving} disabled={dirtyCount === 0 || invalid}>
            <Save size={16} />
            حفظ العد
          </Button>
          {dirtyCount > 0 ? (
            <span className="text-sm font-medium text-amber-700">{formatCount(dirtyCount, "تعديل غير محفوظ", "تعديلات غير محفوظة")}</span>
          ) : (
            <span className="text-sm text-slate-500">كل الكميات محفوظة</span>
          )}
          {invalid && <span className="text-sm text-red-600">صحّح الكميات المظللة بالأحمر أولًا</span>}
        </div>
      )}
    </form>
  );
}

export default CountSheet;
