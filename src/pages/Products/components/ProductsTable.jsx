// The products table: columns (+ «الضريبة %», Week 9) + row actions (الوحدات · تعديل · السجل · حذف). The page keeps the filters and the modals.
// Usage: <ProductsTable products={filteredProducts} onUnits={setUnitsProduct} onEdit={openEdit} onDelete={setProductToDelete} />
// onEdit / onDelete = null → that button is not shown (no products.manage).
import { Boxes, Pencil, Trash2 } from "lucide-react";
import AuditLogButton from "../../../components/documents/AuditLogButton";
import Button from "../../../components/ui/Button";
import DataTable from "../../../components/ui/DataTable";
import ProductImage from "../../../components/ui/ProductImage";
import StackedCell from "../../../components/ui/StackedCell";
import { formatCount, formatMoney, formatNumber } from "../../../utils/format";
import { ITEM_TYPES, getLabel } from "../../../utils/labels";

// Prices are Decimal(18,4): show at least 2 and at most 4 decimals ("15" → "15.00").
function renderPrice(value) {
  return <span dir="ltr">{formatMoney(value, { maxDecimals: 4 })}</span>;
}

// Small colored label for the item type: مخزني (blue) / خدمي (gray).
function renderItemType(row) {
  const isService = row.itemType === "SERVICE";
  return (
    <span
      className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${
        isService ? "bg-slate-100 text-slate-600" : "bg-primary-soft text-primary"
      }`}
    >
      {getLabel(ITEM_TYPES, row.itemType)}
    </span>
  );
}

// Week 8 (FRONTEND_WEEK8_READ_FIRST 0.4): the warranty months, only when the product has one ("ضمان 12 شهر").
function renderWarranty(row) {
  if (!(Number(row.warrantyMonths) > 0)) return null;
  return <span className="whitespace-nowrap">ضمان {formatCount(row.warrantyMonths, "شهر", "شهور")}</span>;
}

// Week 9: the product's tax rate: "0" → «معفي» (gray), else "14%".
function renderTax(row) {
  if (Number(row.taxPercent) === 0) return <span className="text-slate-500">معفي</span>;
  return <span dir="ltr">{formatNumber(row.taxPercent)}%</span>;
}

// Secondary info is stacked under the main value (StackedCell) so the table fits without scrolling:
// code / barcode · image + name / category · unit / type (+ the warranty) · wholesale / bulk wholesale.
const COLUMNS = [
  {
    key: "code",
    label: "الكود",
    render: (row) => <StackedCell main={row.code} sub={row.barcode && <span dir="ltr">{row.barcode}</span>} />,
  },
  {
    key: "name",
    label: "الاسم",
    // Week 8: the image in a fixed box (no jump), downloaded only when the row comes on screen.
    render: (row) => (
      <span className="flex items-center gap-3">
        <ProductImage product={row} lazy />
        <StackedCell
          main={<span className="block max-w-56 whitespace-normal">{row.name}</span>}
          sub={row.category?.name}
        />
      </span>
    ),
  },
  {
    key: "primaryItemUnit",
    label: "الوحدة",
    render: (row) => (
      <StackedCell
        main={row.primaryItemUnit?.name ?? "-"}
        sub={
          <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
            {renderItemType(row)}
            {renderWarranty(row)}
          </span>
        }
      />
    ),
  },
  { key: "retailPrice", label: "سعر التجزئة", render: (row) => renderPrice(row.retailPrice) },
  // Week 9: the two wholesale tiers share one column (the tax column needs the room at 1280 px).
  {
    key: "wholesalePrice",
    label: (
      <StackedCell main="سعر الجملة" sub="جملة الجملة" />
    ),
    render: (row) => (
      <StackedCell
        main={renderPrice(row.wholesalePrice)}
        sub={<span className="whitespace-nowrap">جملة الجملة {renderPrice(row.bulkWholesalePrice)}</span>}
      />
    ),
  },
  { key: "taxPercent", label: "الضريبة %", render: renderTax },
];

function ProductsTable({ products, onUnits, onEdit, onDelete }) {
  return (
    // dense (Week 9): with «الضريبة %» the 7 columns fit at 1280 px (sidebar open) only with the smaller padding.
    <DataTable
      dense
      columns={COLUMNS}
      rows={products}
      renderActions={(product) => (
        <>
          {/* SERVICE products have no packing units (no stock). */}
          <Button
            variant="ghost"
            size="icon"
            title={product.itemType === "SERVICE" ? "الخدمات ليس لها وحدات تعبئة" : "الوحدات"}
            aria-label={`وحدات ${product.name}`}
            disabled={product.itemType === "SERVICE"}
            onClick={() => onUnits(product)}
          >
            <Boxes size={16} />
          </Button>
          {onEdit && (
            <Button
              variant="ghost"
              size="icon"
              title="تعديل"
              aria-label={`تعديل ${product.name}`}
              onClick={() => onEdit(product)}
            >
              <Pencil size={16} />
            </Button>
          )}
          <AuditLogButton entityType="Product" record={product} icon label={`السجل — ${product.name}`} />
          {onDelete && (
            <Button
              variant="danger-ghost"
              size="icon"
              title="حذف"
              aria-label={`حذف ${product.name}`}
              onClick={() => onDelete(product)}
            >
              <Trash2 size={16} />
            </Button>
          )}
        </>
      )}
    />
  );
}

export default ProductsTable;
