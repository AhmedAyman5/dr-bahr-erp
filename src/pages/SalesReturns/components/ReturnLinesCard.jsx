// The "البنود" card of a sales return's details: the saved lines (read only), numbered in the server's order (by id,
// the order its post errors use). Under the quantity: "= 12 قطعة" and what the invoice line sold. Under the price of a
// POSTED / CANCELLED STOCK line: the cost the goods came back with ("تكلفة القطعة" / "تكلفة البند", set by the server
// on post, in the default currency). SERVICE: "خدمة — لا تدخل المخزن".
// A posted / cancelled return: "كارت الصنف" on each STOCK line. errorLineIndex: the line of a failed action (red).
// primaryUnits = Map productId → primary unit name; defaultSymbol = the default currency's symbol (costs).
// Without cost.view (canViewCost) the server leaves stockUnitCost / lineCost out: no cost lines under the price.
import ItemCardButton from "../../../components/ui/ItemCardButton";
import SectionCard from "../../../components/documents/SectionCard";
import LineTaxText from "../../../components/documents/LineTaxText";
import DataTable from "../../../components/ui/DataTable";
import StackedCell from "../../../components/ui/StackedCell";
import useSessionUser from "../../../hooks/useSessionUser";
import { canOpenPage } from "../../../routes/pagePermissions";
import { canViewCost } from "../../../utils/permissions";
import { formatMoney, formatMoney4, formatNumber, formatQuantity } from "../../../utils/format";

function renderProduct(line) {
  return (
    <StackedCell
      main={<span className="block max-w-56 whitespace-normal">{line.product?.name ?? "-"}</span>}
      sub={
        <>
          {line.product?.code}
          {line.notes && <span className="block max-w-56 whitespace-normal">{line.notes}</span>}
        </>
      }
    />
  );
}

function ReturnLinesCard({ ret, primaryUnits, defaultSymbol, errorLineIndex }) {
  // "كارت الصنف" of each line: no column when the item card is refused (Week 5).
  const user = useSessionUser();
  const canOpenItemCard = canOpenPage(user, "/item-card");
  const hasCost = canViewCost(user) && ret.status !== "DRAFT";

  // Under the quantity: "= 12 قطعة" (factor ≠ 1) and what the invoice line sold.
  function renderQuantity(line) {
    const pieces =
      Number(line.unitFactor) !== 1
        ? `= ${formatQuantity(line.baseQuantity)} ${primaryUnits.get(line.productId) || "بالوحدة الأساسية"}`
        : "";
    const source = line.salesInvoiceLine
      ? `من بند الفاتورة: ${formatQuantity(line.salesInvoiceLine.quantity)} ${line.itemUnit?.name ?? ""}`
      : "";
    return (
      <StackedCell
        main={<span dir="ltr">{formatQuantity(line.quantity)}</span>}
        sub={
          pieces || source ? (
            <>
              {pieces && <span className="block">{pieces}</span>}
              {source && <span className="block max-w-36 whitespace-normal">{source}</span>}
            </>
          ) : null
        }
      />
    );
  }

  // Under the price: SERVICE → no stock; a POSTED / CANCELLED STOCK line → its saved cost.
  function renderPriceSub(line) {
    if (line.product?.itemType === "SERVICE") return "خدمة — لا تدخل المخزن";
    if (!hasCost) return null;
    return (
      <>
        <span className="block">
          تكلفة القطعة: <span dir="ltr">{formatMoney4(line.stockUnitCost)}</span> {defaultSymbol}
        </span>
        <span className="block">
          تكلفة البند: <span dir="ltr">{formatMoney(line.lineCost)}</span> {defaultSymbol}
        </span>
      </>
    );
  }

  const columns = [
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
    { key: "quantity", label: "الكمية", render: renderQuantity },
    {
      key: "unitPrice",
      label: "سعر البيع",
      render: (line) => {
        const sub = renderPriceSub(line);
        return (
          <StackedCell
            main={<span dir="ltr">{formatMoney4(line.unitPrice)}</span>}
            sub={sub && <span className="block max-w-40 whitespace-normal">{sub}</span>}
          />
        );
      },
    },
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

  // "كارت الصنف" of a STOCK line once its quantities moved (POSTED / CANCELLED).
  function renderLineActions(line, index) {
    if (line.product?.itemType !== "STOCK") return null;
    return (
      <ItemCardButton productId={line.productId} warehouseId={ret.warehouseId} label={`كارت الصنف — البند ${index + 1}`} />
    );
  }

  return (
    <SectionCard title="البنود">
      <DataTable
        columns={columns}
        rows={ret.lines}
        renderActions={hasCost && canOpenItemCard ? renderLineActions : undefined}
        rowClassName={(_, index) => (index === errorLineIndex ? "bg-red-50" : "")}
      />
    </SectionCard>
  );
}

export default ReturnLinesCard;
