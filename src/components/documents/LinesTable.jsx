// The editable lines (البنود) of a document form: one row per product.
// Presentational: the page keeps the lines (useState) and loads the units; this table never calls the API.
// The line objects and their helpers (newLine, validateLines, ...): utils/documentLines.js. Columns: linesTableColumns.jsx.
//
// Usage:
//   <LinesTable
//     lines={lines}                       // the line objects (utils/documentLines.js)
//     onChange={setLines}                 // receives the whole new array
//     products={products}                 // GET /products (all of them: SERVICE is allowed on documents)
//     unitsByProduct={unitsByProduct}     // { [productId]: { status: "loading" | "ready" | "missing" | "error", units } }
//     onLoadUnits={loadUnits}             // (productId) → the page loads GET /products/:id/units (if not cached)
//     errors={lineErrors}                 // per row: { productId, itemUnitId, quantity, price, discount, notes }
//     highlightIndex={rowWithServerError} // red row + scrolled into view (a server "lines.N" error), or null
//     priceLabel="سعر الوحدة"             // the price column (decided per document; a long one wraps)
//     showDiscount                        // false → no line discount column (returns)
//     showPrice                           // false → no price, line discount or الإجمالي column (stock transfers)
//     showBaseQuantity                    // gray "= 120 قطعة" under the quantity (invoices: stock is in pieces)
//     extraColumns={[]}                   // more inputs before الإجمالي: { key, label, render(line, index, update) }
//     renderLineDetails={(line, index, update) => <LineExpiryFields ... />} // more fields UNDER the product
//     getLineLinks={(line, index, update) => [{ key, label: "+ رقم التشغيلة", onClick }]} // next to "+ ملاحظة للبند"
//     disabled={saving}
//   />
// update(changes) merges changes into that line (e.g. update({ batchOpen: true })).
//
// Behaviour:
// - الصنف: searchable (name, code, barcode). Choosing a product selects its primary unit; another product resets
//   the unit (quantity / price stay). الوحدة is disabled until a product is chosen: "قطعة", "كرتونة (12 قطعة)".
// - خصم البند: one input + a "%" / "مبلغ" toggle; empty = no discount.
// - "+ ملاحظة للبند" opens a notes input under the product (max 250); a row with notes shows it open.
//   getLineLinks adds more "+ ..." links in the same row (the page decides when each is shown).
// - showBaseQuantity: only when the unit's factor ≠ 1 and the quantity is a number above 0 (10 كرتونة × 12).
// - "إضافة بند" adds an empty row and focuses its product. There is always at least one row. Removing a row with
//   data asks first; an empty row is removed directly. Completely empty rows are ignored on save.
// - الإجمالي: live preview (utils/documentTotals). The server computes the real totals.
// - showPrice={false}: a document without prices (stock transfer): product, unit, quantity (+ "= 24 قطعة"), notes,
//   renderLineDetails and delete only; validate it with validateLines(lines, { requirePrice: false }).
// - Fits 1280×720 at font size متوسط; when it overflows (كبير) DataTable's fade + sticky delete column work.
import { useEffect, useRef, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import Button from "../ui/Button";
import ConfirmDialog from "../ui/ConfirmDialog";
import DataTable from "../ui/DataTable";
import { getLinesTableColumns } from "./linesTableColumns";
import { isEmptyLine, newLine } from "../../utils/documentLines";

function LinesTable({
  lines,
  onChange,
  products = [],
  unitsByProduct = {},
  onLoadUnits,
  errors = [],
  highlightIndex = null,
  priceLabel = "سعر الوحدة",
  showDiscount = true,
  showPrice = true,
  showBaseQuantity = false,
  extraColumns = [],
  renderLineDetails,
  getLineLinks,
  disabled = false,
}) {
  const containerRef = useRef(null);
  // The row just added by "إضافة بند": its product search gets the focus.
  const [focusKey, setFocusKey] = useState(null);
  const [indexToDelete, setIndexToDelete] = useState(null);

  const productById = new Map(products.map((product) => [product.id, product]));

  // A server error on a line: bring that row into view.
  useEffect(() => {
    if (highlightIndex === null || highlightIndex === undefined) return;
    const row = containerRef.current?.querySelectorAll("tbody tr")[highlightIndex];
    row?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [highlightIndex]);

  function updateLine(index, changes) {
    onChange(lines.map((line, lineIndex) => (lineIndex === index ? { ...line, ...changes } : line)));
  }

  function chooseProduct(index, productId) {
    const product = productById.get(productId);
    // The primary unit is known from the product list right away; the other units come from onLoadUnits.
    updateLine(index, {
      productId,
      itemUnitId: product?.primaryItemUnitId ?? "",
      savedProductName: "",
      savedProductCode: "",
      savedUnitName: "",
    });
    onLoadUnits?.(productId);
  }

  function addLine() {
    const line = newLine();
    setFocusKey(line.key);
    onChange([...lines, line]);
  }

  function removeLine(index) {
    const rest = lines.filter((_, lineIndex) => lineIndex !== index);
    onChange(rest.length > 0 ? rest : [newLine()]);
  }

  function askRemove(index) {
    if (isEmptyLine(lines[index])) removeLine(index);
    else setIndexToDelete(index);
  }

  const shownColumns = getLinesTableColumns({
    products,
    productById,
    unitsByProduct,
    onLoadUnits,
    errors,
    focusKey,
    priceLabel,
    showDiscount,
    showPrice,
    showBaseQuantity,
    extraColumns,
    renderLineDetails,
    getLineLinks,
    disabled,
    updateLine,
    chooseProduct,
  });

  return (
    <div ref={containerRef}>
      <DataTable
        dense
        columns={shownColumns}
        rows={lines}
        rowKey="key"
        rowClassName={(_, index) => `align-top ${index === highlightIndex ? "bg-red-50" : ""}`}
        actionsLabel={<span className="sr-only">حذف البند</span>}
        renderActions={(line, index) => (
          <Button
            variant="danger-ghost"
            size="icon" className="mt-0.5"
            title="حذف البند"
            aria-label={`حذف البند رقم ${index + 1}`}
            onClick={() => askRemove(index)}
            disabled={disabled}
          >
            <Trash2 size={16} />
          </Button>
        )}
      />
      <div className="mt-3">
        <Button variant="secondary" onClick={addLine} disabled={disabled}>
          <Plus size={16} />
          إضافة بند
        </Button>
      </div>

      <ConfirmDialog
        open={indexToDelete !== null}
        title="حذف البند"
        message={`حذف البند رقم ${(indexToDelete ?? 0) + 1}؟`}
        confirmLabel="حذف البند"
        onConfirm={() => {
          removeLine(indexToDelete);
          setIndexToDelete(null);
        }}
        onCancel={() => setIndexToDelete(null)}
      />
    </div>
  );
}

export default LinesTable;
