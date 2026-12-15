// The "البنود" card of a return's details: the saved lines (read only), numbered in the server's order (by id, the
// order its post errors use). Under the quantity: "= 24 قطعة" and, for a linked line, what the invoice line bought.
// A posted / cancelled return: "كارت الصنف" on each STOCK line. errorLineIndex: the line of a failed action (red).
// primaryUnits = Map productId → primary unit name.
// Without cost.view (canViewCost) the server leaves unitCost out: no "سعر الوحدة" column (the line total stays).
import ItemCardButton from "../../../components/ui/ItemCardButton";
import SectionCard from "../../../components/documents/SectionCard";
import LineTaxText from "../../../components/documents/LineTaxText";
import DataTable from "../../../components/ui/DataTable";
import StackedCell from "../../../components/ui/StackedCell";
import useSessionUser from "../../../hooks/useSessionUser";
import { canOpenPage } from "../../../routes/pagePermissions";
import { canViewCost } from "../../../utils/permissions";
import { formatMoney4, formatNumber, formatQuantity } from "../../../utils/format";

function renderProduct(line) {
  return (
    <StackedCell
      main={<span className="block max-w-56 whitespace-normal">{line.product?.name ?? "-"}</span>}
      sub={
        <>
          {line.product?.code}
          {line.product?.itemType === "SERVICE" && <span className="block">خدمة — لا تخرج من المخزن</span>}
          {line.notes && <span className="block max-w-56 whitespace-normal">{line.notes}</span>}
        </>
      }
    />
  );
}

function ReturnLinesCard({ ret, primaryUnits, errorLineIndex }) {
  // "كارت الصنف" of each line: no column when the item card is refused (Week 5).
  const user = useSessionUser();
  const canOpenItemCard = canOpenPage(user, "/item-card");
  const showCost = canViewCost(user);
  // Under the quantity: "= 24 قطعة" (factor ≠ 1) and, for a linked line, what the invoice line bought.
  function renderQuantity(line) {
    const pieces =
      Number(line.unitFactor) !== 1
        ? `= ${formatQuantity(line.baseQuantity)} ${primaryUnits.get(line.productId) || "بالوحدة الأساسية"}`
        : "";
    const source = line.purchaseInvoiceLine
      ? `من بند الفاتورة: ${formatQuantity(line.purchaseInvoiceLine.quantity)} ${line.itemUnit?.name ?? ""}`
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
    { key: "quantity", label: "الكمية", render: renderQuantity },
    { key: "unitCost", label: "سعر الوحدة", render: (line) => <span dir="ltr">{formatMoney4(line.unitCost)}</span> },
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
  const columns = showCost ? allColumns : allColumns.filter((column) => column.key !== "unitCost");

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
        renderActions={ret.status !== "DRAFT" && canOpenItemCard ? renderLineActions : undefined}
        rowClassName={(_, index) => (index === errorLineIndex ? "bg-red-50" : "")}
      />
    </SectionCard>
  );
}

export default ReturnLinesCard;
