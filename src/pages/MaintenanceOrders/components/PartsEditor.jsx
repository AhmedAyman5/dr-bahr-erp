// «قطع الغيار» of an open order in warranty (maintenance.create): an editable lines table, saved with «حفظ قطع الغيار»
// (PUT: the WHOLE list again; every row removed = [] clears them). Nothing leaves the stock here: the parts go out
// on «تسليم» (the server checks the stock then).
// Columns: الصنف (STOCK) · الوحدة · الكمية (+ "= 2 قطعة") · المخزن* (the order's branch, without the damaged-goods
// warehouse) + under the product the stock of the row's warehouse (StockHint: amber when the parts need more pieces
// than it has — a warning only). The rows are the page's state (`lines` / onChange): it knows about unsaved parts.
import { useState } from "react";
import { Save } from "lucide-react";
import LinesTable from "../../../components/documents/LinesTable";
import SectionCard from "../../../components/documents/SectionCard";
import StockHint from "../../../components/documents/StockHint";
import Alert from "../../../components/ui/Alert";
import Button from "../../../components/ui/Button";
import Select from "../../../components/ui/Select";
import useLoadData from "../../../hooks/useLoadData";
import useProductUnits from "../../../hooks/useProductUnits";
import { clearChangedLineMarks, filledLineIndexes } from "../../../utils/documentLines";
import { freeStockItems, getShortProducts, piecesByProduct, toStockMap } from "../../../utils/documentStock";
import { getLineError, isNotFoundError } from "../../../utils/errors";
import { withMissing } from "../../../utils/documents";
import { withoutDamaged } from "../../../utils/warehouses";
import { getMaintenanceErrorMessage, withoutPartPrefix } from "../maintenanceErrors";
import { validateParts } from "../maintenanceHelpers";
import { getProductUnits, getWarehouseStock, saveParts } from "../maintenanceOrdersApi";

// The stock of each warehouse → Map warehouseId → toStockMap (a deleted warehouse: none).
async function loadStocks(warehouseIds) {
  const rows = await Promise.all(
    warehouseIds.map(async (id) => {
      try {
        return await getWarehouseStock(id);
      } catch (err) {
        if (isNotFoundError(err)) return [];
        throw err;
      }
    }),
  );
  return new Map(warehouseIds.map((id, index) => [id, toStockMap(rows[index])]));
}

// order = the saved order; lines / onChange = the page's part rows; lists = { products, inventories };
// initialUnits = the units of the saved parts; dirty = the rows differ from the saved parts;
// errorLineIndex = the part a failed delivery pointed at; onSaved(updated) after a save.
function PartsEditor({ order, lines, onChange, dirty, lists, initialUnits, errorLineIndex, onSaved }) {
  const stockProducts = lists.products.filter((product) => product.itemType === "STOCK");
  const productById = new Map(stockProducts.map((product) => [product.id, product]));
  const warehouses = withoutDamaged(lists.inventories.filter((inventory) => inventory.branchId === order.branchId));
  const warehouseIds = warehouses.map((warehouse) => warehouse.id);

  const [unitsByProduct, loadUnits] = useProductUnits(initialUnits, getProductUnits);
  const [lineErrors, setLineErrors] = useState([]);
  const [highlightIndex, setHighlightIndex] = useState(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const stocks = useLoadData(() => loadStocks(warehouseIds), [warehouseIds.join(",")]);
  const stockReady = !stocks.loading && !stocks.error && Boolean(stocks.data);
  // The pieces needed per warehouse (its rows added up) vs what it has → "<warehouseId>:<productId>" short.
  const short = new Set();
  if (stockReady) {
    for (const warehouseId of warehouseIds) {
      const rows = lines.filter((line) => line.warehouseId === warehouseId);
      const needed = piecesByProduct(freeStockItems({ lines: rows }, productById, unitsByProduct));
      const stockMap = stocks.data.get(warehouseId) ?? new Map();
      for (const productId of getShortProducts(needed, stockMap)) short.add(`${warehouseId}:${productId}`);
    }
  }

  // A new row with a product and no warehouse takes the branch's only warehouse.
  function changeLines(next) {
    const filled = warehouses.length === 1
      ? next.map((line) => (line.productId && !line.warehouseId ? { ...line, warehouseId: warehouses[0].id } : line))
      : next;
    const marks = clearChangedLineMarks(lines, filled, lineErrors, highlightIndex);
    setLineErrors(marks.lineErrors);
    setHighlightIndex(marks.highlightIndex);
    setError("");
    onChange(filled);
  }

  async function handleSave() {
    const checked = validateParts(lines);
    setLineErrors(checked.lineErrors);
    if (!checked.ok) {
      setError("راجع القطع المحددة باللون الأحمر");
      return;
    }
    setSaving(true);
    try {
      const updated = await saveParts(order.id, lines);
      setLineErrors([]);
      setHighlightIndex(null);
      setError("");
      onSaved(updated);
    } catch (err) {
      const message = getMaintenanceErrorMessage(err, { action: "parts" });
      setError(message);
      const lineError = getLineError(err);
      const index = lineError ? filledLineIndexes(lines)[lineError.lineIndex] : undefined;
      if (index !== undefined) {
        setHighlightIndex(index);
        if (lineError.field) {
          const next = [...lineErrors];
          next[index] = { ...next[index], [lineError.field]: withoutPartPrefix(message) };
          setLineErrors(next);
        }
      }
    }
    setSaving(false);
  }

  const warehouseColumn = {
    key: "warehouseId",
    label: "المخزن",
    render: (line, index, update) => {
      const saved = order.parts.find((part) => part.warehouseId === line.warehouseId);
      const choice = withMissing(
        warehouses.map((warehouse) => ({ value: warehouse.id, label: warehouse.name })),
        line.warehouseId ?? "",
        saved?.warehouse?.name,
      );
      return (
        <Select
          aria-label={`المخزن — القطعة ${index + 1}`}
          value={line.warehouseId ?? ""}
          onChange={(event) => update({ warehouseId: event.target.value })}
          options={choice.options}
          placeholder="اختر المخزن"
          error={lineErrors[index]?.warehouseId}
          readOnly={saving}
          className="w-44"
          selectClassName={choice.missing ? "text-slate-400" : ""}
        />
      );
    },
  };

  function renderLineDetails(line) {
    const product = productById.get(line.productId);
    if (!product || !line.warehouseId || !warehouseIds.includes(line.warehouseId)) return null;
    return (
      <StockHint
        itemType={product.itemType}
        stock={stockReady ? stocks.data.get(line.warehouseId)?.get(product.id) : undefined}
        stockReady={stockReady}
        unitName={product.primaryItemUnit?.name || "قطعة"}
        short={short.has(`${line.warehouseId}:${product.id}`)}
      />
    );
  }

  return (
    <SectionCard title="قطع الغيار">
      {error && (
        <Alert type="error" className="mb-3">
          {error}
        </Alert>
      )}
      {warehouses.length === 0 && (
        <Alert type="warning" className="mb-3">
          مفيش مخازن في فرع الأمر تقدر تطلّع منها قطع غيار.
        </Alert>
      )}
      <LinesTable
        lines={lines}
        onChange={changeLines}
        products={stockProducts}
        unitsByProduct={unitsByProduct}
        onLoadUnits={loadUnits}
        errors={lineErrors}
        highlightIndex={highlightIndex ?? errorLineIndex}
        showPrice={false}
        showBaseQuantity
        showNotes={false}
        extraColumns={[warehouseColumn]}
        renderLineDetails={renderLineDetails}
        disabled={saving}
      />
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Button onClick={handleSave} loading={saving} disabled={!dirty}>
          <Save size={16} />
          حفظ قطع الغيار
        </Button>
        <p className="text-xs text-slate-500">
          {dirty
            ? "فيه تغييرات في القطع لسه ما اتحفظتش."
            : "القطع بتخرج من المخزن لما تسلّم الجهاز بس. لو الجهاز اتغيّر بجديد، ضيف نفس الصنف كقطعة."}
        </p>
      </div>
    </SectionCard>
  );
}

export default PartsEditor;
