// «قطع الغيار» read only: a delivered / cancelled order in warranty, or a user who can't edit them. الصنف · الوحدة ·
// الكمية (+ "= 2 قطعة") · المخزن, then — once delivered and ONLY with cost.view — «تكلفة القطعة» (the warehouse's
// average at the delivery) and «التكلفة» (the part's total), both the server's. Without cost.view the server leaves
// those keys out: the columns are not rendered at all (CLAUDE.md §3 Week 5 rule 4).
// A delivered order (even cancelled later): "كارت الصنف" of the part in its warehouse.
import SectionCard from "../../../components/documents/SectionCard";
import DataTable from "../../../components/ui/DataTable";
import EmptyState from "../../../components/ui/EmptyState";
import ItemCardButton from "../../../components/ui/ItemCardButton";
import StackedCell from "../../../components/ui/StackedCell";
import useSessionUser from "../../../hooks/useSessionUser";
import { canOpenPage } from "../../../routes/pagePermissions";
import { formatMoney, formatMoney4, formatQuantity } from "../../../utils/format";
import { canViewCost } from "../../../utils/permissions";

function PartsTable({ order, errorLineIndex = null }) {
  const user = useSessionUser();
  const delivered = Boolean(order.deliveredDate);
  const showCost = canViewCost(user) && delivered;
  const columns = [
    { key: "number", label: "#", render: (_, index) => <span className="text-slate-500">{index + 1}</span> },
    {
      key: "product",
      label: "الصنف",
      render: (part) => (
        <StackedCell main={<span className="block max-w-56 whitespace-normal">{part.product?.name ?? "-"}</span>} sub={part.product?.code} />
      ),
    },
    { key: "unit", label: "الوحدة", render: (part) => part.itemUnit?.name ?? "-" },
    {
      key: "quantity",
      label: "الكمية",
      render: (part) => (
        <StackedCell
          main={<span dir="ltr">{formatQuantity(part.quantity)}</span>}
          sub={Number(part.baseQuantity) !== Number(part.quantity) ? `= ${formatQuantity(part.baseQuantity)} بالوحدة الأساسية` : null}
        />
      ),
    },
    { key: "warehouse", label: "المخزن", render: (part) => part.warehouse?.name ?? "-" },
    ...(showCost
      ? [
          {
            key: "unitCost",
            label: "تكلفة القطعة",
            render: (part) => (
              <span dir="ltr" className="whitespace-nowrap">
                {formatMoney4(part.unitCost)}
              </span>
            ),
          },
          {
            key: "totalCost",
            label: "التكلفة",
            render: (part) => (
              <span dir="ltr" className="whitespace-nowrap font-semibold">
                {formatMoney(part.totalCost)}
              </span>
            ),
          },
        ]
      : []),
  ];

  function renderActions(part, index) {
    return <ItemCardButton productId={part.productId} warehouseId={part.warehouseId} label={`كارت الصنف — القطعة ${index + 1}`} />;
  }

  return (
    <SectionCard title="قطع الغيار">
      {order.parts.length === 0 ? (
        <EmptyState message="مفيش قطع غيار على الأمر" />
      ) : (
        <DataTable
          columns={columns}
          rows={order.parts}
          renderActions={delivered && canOpenPage(user, "/item-card") ? renderActions : undefined}
          rowClassName={(_, index) => (index === errorLineIndex ? "bg-red-50" : "")}
        />
      )}
    </SectionCard>
  );
}

export default PartsTable;
