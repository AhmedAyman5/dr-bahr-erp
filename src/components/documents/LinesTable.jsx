// The editable lines (البنود) of a document form: one row per product.
// Presentational: the page keeps the lines (useState) and loads the units; this table never calls the API.
// The line objects and their helpers (newLine, validateLines, ...): utils/documentLines.js.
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
import Input from "../ui/Input";
import SearchSelect from "../ui/SearchSelect";
import Select from "../ui/Select";
import LineDiscountInput from "./LineDiscountInput";
import LineNotesInput from "./LineNotesInput";
import { calcLineTotal } from "../../utils/documentTotals";
import { getBaseQuantityText, getUnitOptions, isEmptyLine, newLine } from "../../utils/documentLines";
import { formatMoney4 } from "../../utils/format";

const DECIMAL_INPUT = { inputMode: "decimal", dir: "ltr", autoComplete: "off" };
// The columns of a document with prices (hidden by showPrice={false}).
const PRICE_COLUMN_KEYS = ["price", "discount", "total"];
const LINK_CLASSES =
  "rounded text-xs text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-primary/40";

function RequiredLabel({ children }) {
  return (
    <>
      {children}
      <span className="ms-0.5 text-red-600">*</span>
    </>
  );
}

function productOption(product) {
  const sub = product.itemType === "SERVICE" ? `${product.code} · خدمي` : product.code;
  return { value: product.id, label: product.name, sub, keywords: `${product.code} ${product.barcode ?? ""}` };
}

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

  const productOptions = products.map(productOption);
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

  // The "+ ..." links under the product: the page's links (e.g. رقم التشغيلة), then the notes link.
  function renderLinks(line, index) {
    const links = getLineLinks ? getLineLinks(line, index, (changes) => updateLine(index, changes)) : [];
    if (!line.notesOpen) {
      links.push({ key: "notes", label: "+ ملاحظة للبند", onClick: () => updateLine(index, { notesOpen: true }) });
    }
    if (links.length === 0) return null;
    return (
      <div className="mt-1 flex flex-wrap gap-x-3">
        {links.map((link) => (
          <button key={link.key} type="button" onClick={link.onClick} disabled={disabled} className={LINK_CLASSES}>
            {link.label}
          </button>
        ))}
      </div>
    );
  }

  const columns = [
    {
      key: "number",
      label: "#",
      render: (_, index) => <span className="block w-5 pt-2 text-slate-500">{index + 1}</span>,
    },
    {
      key: "product",
      label: <RequiredLabel>الصنف</RequiredLabel>,
      render: (line, index) => (
        <div className="w-48">
          <SearchSelect
            aria-label={`الصنف — البند ${index + 1}`}
            value={line.productId}
            onChange={(value) => chooseProduct(index, value)}
            options={productOptions}
            placeholder="ابحث بالاسم أو الكود"
            missingLabel={`${line.savedProductName || "صنف"} (محذوف)`}
            error={errors[index]?.productId}
            autoFocus={line.key === focusKey}
            disabled={disabled}
          />
          {renderLineDetails?.(line, index, (changes) => updateLine(index, changes))}
          {line.notesOpen && (
            <LineNotesInput
              rowNumber={index + 1}
              value={line.notes}
              onChange={(notes) => updateLine(index, { notes })}
              error={errors[index]?.notes}
              disabled={disabled}
            />
          )}
          {renderLinks(line, index)}
        </div>
      ),
    },
    {
      key: "unit",
      label: <RequiredLabel>الوحدة</RequiredLabel>,
      render: (line, index) => {
        const entry = unitsByProduct[line.productId];
        const { options, unitMissing } = getUnitOptions(line, entry, productById.get(line.productId));
        return (
          <div className="w-36">
            <Select
              aria-label={`الوحدة — البند ${index + 1}`}
              value={line.itemUnitId}
              onChange={(event) => updateLine(index, { itemUnitId: event.target.value, savedUnitName: "" })}
              options={options}
              // Only while nothing is chosen: then the list is exactly the product's units.
              placeholder={line.itemUnitId ? undefined : "اختر الوحدة"}
              readOnly={!line.productId || disabled}
              error={errors[index]?.itemUnitId}
              selectClassName={unitMissing ? "text-slate-400" : ""}
            />
            {entry?.status === "error" && (
              <button
                type="button"
                onClick={() => onLoadUnits?.(line.productId, { retry: true })}
                className="mt-1 text-start text-xs text-red-600 underline"
              >
                تعذر تحميل الوحدات، إعادة المحاولة
              </button>
            )}
          </div>
        );
      },
    },
    {
      key: "quantity",
      label: <RequiredLabel>الكمية</RequiredLabel>,
      render: (line, index) => {
        const baseQuantity = showBaseQuantity ? getBaseQuantityText(line, unitsByProduct[line.productId]) : "";
        return (
          <div className="w-20">
            <Input
              aria-label={`الكمية — البند ${index + 1}`}
              {...DECIMAL_INPUT}
              value={line.quantity}
              onChange={(event) => updateLine(index, { quantity: event.target.value })}
              error={errors[index]?.quantity}
              disabled={disabled}
            />
            {baseQuantity && <p className="mt-1 whitespace-normal text-xs text-slate-500">{baseQuantity}</p>}
          </div>
        );
      },
    },
    {
      key: "price",
      // A long label ("سعر شراء الوحدة") wraps on two lines instead of widening the table.
      label: (
        <span className="inline-block max-w-24 whitespace-normal">
          <RequiredLabel>{priceLabel}</RequiredLabel>
        </span>
      ),
      render: (line, index) => (
        <Input
          className="w-24"
          aria-label={`${priceLabel} — البند ${index + 1}`}
          {...DECIMAL_INPUT}
          value={line.price}
          onChange={(event) => updateLine(index, { price: event.target.value })}
          error={errors[index]?.price}
          disabled={disabled}
        />
      ),
    },
    ...(showDiscount
      ? [
          {
            key: "discount",
            label: "خصم البند",
            render: (line, index) => (
              <LineDiscountInput
                line={line}
                rowNumber={index + 1}
                error={errors[index]?.discount}
                disabled={disabled}
                onChange={(changes) => updateLine(index, changes)}
              />
            ),
          },
        ]
      : []),
    ...extraColumns.map((column) => ({
      key: column.key,
      label: column.label,
      render: (line, index) => column.render(line, index, (changes) => updateLine(index, changes)),
    })),
    {
      key: "total",
      label: "الإجمالي",
      render: (line) => {
        const total = isEmptyLine(line) ? null : calcLineTotal(line);
        return (
          <span dir="ltr" className="block w-24 pt-2 text-end font-medium">
            {total === null ? "—" : formatMoney4(total)}
          </span>
        );
      },
    },
  ];
  const shownColumns = showPrice ? columns : columns.filter((column) => !PRICE_COLUMN_KEYS.includes(column.key));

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
            className="mt-0.5 px-2"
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
