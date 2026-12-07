// The "البنود" card of a stock transfer's details: the saved lines (read only) with "= 24 قطعة" under the quantity
// and, once posted (or cancelled), "تكلفة القطعة" = the source's average the pieces moved at (set by the server on
// post, in the default currency; the server sends no per-line total, so none is shown).
// A posted / cancelled transfer: "كارت الصنف" of the line in "من مخزن". errorLineIndex: the line of a failed action.
// primaryUnits = Map productId → primary unit name; defaultSymbol = the default currency's symbol.
// Without cost.view (canViewCost) the server leaves unitCost out: no "تكلفة القطعة" column.
import ItemCardButton from "../../../components/ui/ItemCardButton";
import SectionCard from "../../../components/documents/SectionCard";
import DataTable from "../../../components/ui/DataTable";
import StackedCell from "../../../components/ui/StackedCell";
import useSessionUser from "../../../hooks/useSessionUser";
import { canOpenPage } from "../../../routes/pagePermissions";
import { canViewCost } from "../../../utils/permissions";
import { formatMoney4, formatNumber, formatQuantity } from "../../../utils/format";

// The product + its code + the line notes.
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

function TransferLinesCard({ transfer, primaryUnits, defaultSymbol, errorLineIndex }) {
  // "كارت الصنف" of each line: no column when the item card is refused (Week 5).
  const user = useSessionUser();
  const canOpenItemCard = canOpenPage(user, "/item-card");
  const moved = transfer.status !== "DRAFT";
  const showCost = canViewCost(user) && moved;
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
    ...(showCost
      ? [
          {
            key: "unitCost",
            label: "تكلفة القطعة",
            render: (line) => (
              <span className="whitespace-nowrap">
                <span dir="ltr">{formatMoney4(line.unitCost)}</span> {defaultSymbol}
              </span>
            ),
          },
        ]
      : []),
  ];

  // "كارت الصنف" of the line in the source warehouse once its quantities moved.
  function renderLineActions(line, index) {
    return (
      <ItemCardButton
        productId={line.productId}
        warehouseId={transfer.fromWarehouseId}
        label={`كارت الصنف — البند ${index + 1}`}
      />
    );
  }

  return (
    <SectionCard title="البنود">
      <DataTable
        columns={columns}
        rows={transfer.lines}
        renderActions={moved && canOpenItemCard ? renderLineActions : undefined}
        rowClassName={(_, index) => (index === errorLineIndex ? "bg-red-50" : "")}
      />
    </SectionCard>
  );
}

export default TransferLinesCard;
