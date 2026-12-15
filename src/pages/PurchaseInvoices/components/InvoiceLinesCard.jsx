// The "البنود" card of an invoice's details: the saved lines (read only) with the expiry / batch under the product,
// "= 120 قطعة" under the quantity and, once posted, the cost of one piece in the warehouse under the price.
// A posted / cancelled invoice: "كارت الصنف" on each STOCK line. errorLineIndex: the line of a failed action (red).
// primaryUnits = Map productId → primary unit name; defaultSymbol = the default currency's symbol (stock costs).
// Without cost.view (canViewCost) the server leaves unitCost / stockUnitCost out: no "سعر شراء الوحدة" column (the
// discount and the line total stay).
// Week 10 (0.7): a POSTED / CANCELLED invoice with purchase costs (hasLandedCost) gets 2 more columns after the price
// (where «تكلفة القطعة في المخزن» is): «نصيب المصاريف» (landedCost) and «التكلفة الواصلة للقطعة» (landedUnitCost;
// null = a SERVICE line → empty), its header explains it is not the warehouse average. Cost keys: cost.view only.
import { Info } from "lucide-react";
import ItemCardButton from "../../../components/ui/ItemCardButton";
import LineDiscountText from "../../../components/documents/LineDiscountText";
import SectionCard from "../../../components/documents/SectionCard";
import LineTaxText from "../../../components/documents/LineTaxText";
import DataTable from "../../../components/ui/DataTable";
import StackedCell from "../../../components/ui/StackedCell";
import useSessionUser from "../../../hooks/useSessionUser";
import { canOpenPage } from "../../../routes/pagePermissions";
import { canViewCost } from "../../../utils/permissions";
import { LANDED_TEXTS, hasLandedCost } from "../../../utils/documentPrint";
import { dayToText } from "../../../utils/dates";
import { formatMoney4, formatNumber, formatQuantity } from "../../../utils/format";

// The gray line under the product: "صلاحية 30/06/2027 · تشغيلة B12" + the line notes.
function renderProduct(line) {
  const details = [
    line.expiryDate ? `صلاحية ${dayToText(line.expiryDate)}` : "",
    line.batchNumber ? `تشغيلة ${line.batchNumber}` : "",
  ].filter(Boolean);
  return (
    <StackedCell
      main={<span className="block max-w-56 whitespace-normal">{line.product?.name ?? "-"}</span>}
      sub={
        <>
          {line.product?.code}
          {details.length > 0 && (
            <span dir="auto" className="block max-w-56 whitespace-normal">
              {details.join(" · ")}
            </span>
          )}
          {line.notes && <span className="block max-w-56 whitespace-normal">{line.notes}</span>}
        </>
      }
    />
  );
}

function InvoiceLinesCard({ invoice, primaryUnits, defaultSymbol, errorLineIndex }) {
  // "كارت الصنف" of each line: no column when the item card is refused (Week 5).
  const user = useSessionUser();
  const canOpenItemCard = canOpenPage(user, "/item-card");
  const showCost = canViewCost(user);
  // Under the price: the cost of ONE piece in the warehouse (default currency) once posted; SERVICE: no stock.
  function renderPriceSub(line) {
    if (line.product?.itemType === "SERVICE") return "خدمة — لا تدخل المخزن";
    if (invoice.status === "DRAFT") return null;
    return (
      <>
        تكلفة القطعة في المخزن: <span dir="ltr">{formatMoney4(line.stockUnitCost)}</span> {defaultSymbol}
      </>
    );
  }

  const allColumns = [
    { key: "number", label: "#", render: (_, index) => <span className="text-slate-500">{index + 1}</span> },
    { key: "product", label: "الصنف", render: renderProduct },
    {
      key: "unit",
      label: "الوحدة",
      render: (line) => (
        <StackedCell
          main={line.itemUnit?.name ?? "-"}
          sub={Number(line.unitFactor) !== 1 ? `المعامل ${formatNumber(line.unitFactor)}` : null}
        />
      ),
    },
    {
      key: "quantity",
      label: "الكمية",
      render: (line) => (
        <StackedCell
          main={<span dir="ltr">{formatQuantity(line.quantity)}</span>}
          sub={
            Number(line.unitFactor) !== 1
              ? `= ${formatQuantity(line.baseQuantity)} ${primaryUnits.get(line.productId) || "بالوحدة الأساسية"}`
              : null
          }
        />
      ),
    },
    {
      key: "unitCost",
      label: "سعر شراء الوحدة",
      render: (line) => {
        const sub = renderPriceSub(line);
        return (
          <StackedCell
            main={<span dir="ltr">{formatMoney4(line.unitCost)}</span>}
            sub={sub && <span className="block max-w-36 whitespace-normal">{sub}</span>}
          />
        );
      },
    },
    { key: "discount", label: "الخصم", render: (line) => <LineDiscountText line={line} /> },
    { key: "taxPercent", label: "الضريبة %", render: (line) => <LineTaxText rate={line.taxPercent} /> },
    {
      key: "lineTotal",
      label: "الإجمالي",
      render: (line) => (
        <span className="font-semibold">
          <span dir="ltr">{formatMoney4(line.lineTotal)}</span>
        </span>
      ),
    },
  ];
  const landedColumns = [
    {
      key: "landedCost",
      label: LANDED_TEXTS.share,
      render: (line) => <span dir="ltr">{formatMoney4(line.landedCost)}</span>,
    },
    {
      key: "landedUnitCost",
      label: (
        <span title={LANDED_TEXTS.unitCostHint} className="inline-flex cursor-help items-center gap-1">
          {LANDED_TEXTS.unitCost}
          <Info size={14} aria-hidden="true" className="shrink-0 text-slate-400" />
        </span>
      ),
      render: (line) =>
        line.landedUnitCost === null ? null : (
          <span dir="ltr" className="font-semibold">
            {formatMoney4(line.landedUnitCost)}
          </span>
        ),
    },
  ];
  const showLanded = showCost && hasLandedCost(invoice);
  const priceIndex = allColumns.findIndex((column) => column.key === "unitCost") + 1;
  const withLanded = showLanded
    ? [...allColumns.slice(0, priceIndex), ...landedColumns, ...allColumns.slice(priceIndex)]
    : allColumns;
  const columns = showCost ? withLanded : allColumns.filter((column) => column.key !== "unitCost");

  // "كارت الصنف" of a STOCK line once its quantities moved (POSTED / CANCELLED).
  function renderLineActions(line, index) {
    if (line.product?.itemType !== "STOCK") return null;
    return (
      <ItemCardButton productId={line.productId} warehouseId={invoice.warehouseId} label={`كارت الصنف — البند ${index + 1}`} />
    );
  }

  return (
    <SectionCard title="البنود">
      <DataTable
        columns={columns}
        rows={invoice.lines}
        renderActions={invoice.status !== "DRAFT" && canOpenItemCard ? renderLineActions : undefined}
        rowClassName={(_, index) => (index === errorLineIndex ? "bg-red-50" : "")}
      />
    </SectionCard>
  );
}

export default InvoiceLinesCard;
