// The columns of LinesTable (the editable lines of a document form). Used by LinesTable only:
// it passes its props + its handlers (updateLine, chooseProduct) and renders the returned columns.
import Input from "../ui/Input";
import SearchSelect from "../ui/SearchSelect";
import Select from "../ui/Select";
import LineDiscountInput from "./LineDiscountInput";
import LineNotesInput from "./LineNotesInput";
import { calcLineTotal } from "../../utils/documentTotals";
import { getBaseQuantityText, getUnitOptions, isEmptyLine, validateLineTax } from "../../utils/documentLines";
import { formatMoney4 } from "../../utils/format";

const DECIMAL_INPUT = { inputMode: "decimal", dir: "ltr", autoComplete: "off" };
// The columns of a document with prices (hidden by showPrice={false}).
const PRICE_COLUMN_KEYS = ["price", "discount", "tax", "total"];
// The «الضريبة %» input (Week 9): narrow, the look of components/ui/Input.
const TAX_INPUT_CLASSES =
  "block w-12 rounded-lg border bg-white px-1.5 py-2 text-center text-sm outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20";
const LINK_CLASSES =
  "rounded text-xs text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-primary/40";

// A column label with the red "*" (a plain function, not a component: this file exports no component).
function requiredLabel(text) {
  return (
    <>
      {text}
      <span className="ms-0.5 text-red-600">*</span>
    </>
  );
}

function productOption(product) {
  const sub = product.itemType === "SERVICE" ? `${product.code} · خدمي` : product.code;
  return { value: product.id, label: product.name, sub, keywords: `${product.code} ${product.barcode ?? ""}` };
}

// The "+ ..." links under the product: the page's links (e.g. رقم التشغيلة), then the notes link (showNotes false:
// a line without notes, e.g. a maintenance order's spare part).
function renderLinks(line, index, { getLineLinks, updateLine, disabled, showNotes }) {
  const links = getLineLinks ? getLineLinks(line, index, (changes) => updateLine(index, changes)) : [];
  if (showNotes && !line.notesOpen) {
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

// The DataTable columns of LinesTable (without the delete column: DataTable's renderActions).
export function getLinesTableColumns({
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
  showTax,
  extraColumns,
  renderLineDetails,
  getLineLinks,
  showNotes,
  disabled,
  updateLine,
  chooseProduct,
}) {
  const productOptions = products.map(productOption);

  const columns = [
    {
      key: "number",
      label: "#",
      render: (_, index) => <span className="block w-5 pt-2 text-slate-500">{index + 1}</span>,
    },
    {
      key: "product",
      label: requiredLabel("الصنف"),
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
          {showNotes && line.notesOpen && (
            <LineNotesInput
              rowNumber={index + 1}
              value={line.notes}
              onChange={(notes) => updateLine(index, { notes })}
              error={errors[index]?.notes}
              disabled={disabled}
            />
          )}
          {renderLinks(line, index, { getLineLinks, updateLine, disabled, showNotes })}
        </div>
      ),
    },
    {
      key: "unit",
      label: requiredLabel("الوحدة"),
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
      label: requiredLabel("الكمية"),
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
          {requiredLabel(priceLabel)}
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
    ...(showTax
      ? [
          {
            key: "tax",
            // Week 9: the line's own rate (filled from the product by LinesTable's chooseProduct / the scan).
            // The header wraps over the narrow input ("الضريبة" / "%") instead of widening the table.
            label: <span className="inline-block max-w-12 whitespace-normal">{requiredLabel("الضريبة %")}</span>,
            render: (line, index) => {
              const error = errors[index]?.taxPercent;
              const exempt = !validateLineTax(line.taxPercent) && Number(line.taxPercent) === 0;
              // A narrow input. Its (long) error is wider than the cell: it is drawn over the empty space under the line
              // total (the row grows by pb-14 = 3 lines), so the table never gets wider than the screen at 1280×720.
              return (
                <div className={error ? "pb-14" : undefined}>
                  <div className="relative">
                    <input
                      aria-label={`الضريبة % — البند ${index + 1}`}
                      {...DECIMAL_INPUT}
                      value={line.taxPercent}
                      onChange={(event) => updateLine(index, { taxPercent: event.target.value })}
                      aria-invalid={Boolean(error)}
                      disabled={disabled}
                      className={`${TAX_INPUT_CLASSES} ${error ? "border-red-600" : "border-slate-300"}`}
                    />
                    {error && (
                      <p className="absolute start-0 top-full mt-1 w-32 whitespace-normal text-xs text-red-600">{error}</p>
                    )}
                  </div>
                  {exempt && !error && <p className="mt-1 text-xs text-slate-500">معفي</p>}
                </div>
              );
            },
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
  return showPrice ? columns : columns.filter((column) => !PRICE_COLUMN_KEYS.includes(column.key));
}
