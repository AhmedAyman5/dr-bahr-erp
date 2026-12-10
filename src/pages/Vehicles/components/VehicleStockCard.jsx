// «البضاعة على العربية» of a vehicle's details: the rows of its warehouse with quantity > 0 (GET /vehicles/:id stock),
// in the product's PRIMARY unit (stock is always in pieces). متوسط التكلفة only with cost.view (Week 5: the server
// removes costPrice without it; ONE check: showCost). Loading the van = a stock transfer (التحويلات المخزنية).
import SectionCard from "../../../components/documents/SectionCard";
import DataTable from "../../../components/ui/DataTable";
import ItemCardButton from "../../../components/ui/ItemCardButton";
import StackedCell from "../../../components/ui/StackedCell";
import useSessionUser from "../../../hooks/useSessionUser";
import { canOpenPage } from "../../../routes/pagePermissions";
import { formatMoney4, formatQuantity } from "../../../utils/format";

function VehicleStockCard({ vehicle, showCost }) {
  const stock = vehicle.stock ?? [];
  // كارت الصنف needs stock.view: without it the row has no action (no empty actions column).
  const canOpenItemCard = canOpenPage(useSessionUser(), "/item-card");
  const columns = [
    {
      key: "product",
      label: "الصنف",
      render: (row) => <StackedCell main={row.product?.name ?? "-"} sub={<span dir="ltr">{row.product?.code}</span>} />,
    },
    {
      key: "quantity",
      label: "الكمية",
      render: (row) => (
        <span className="whitespace-nowrap">
          <bdi>{formatQuantity(row.quantity)}</bdi> {row.product?.primaryItemUnit?.name ?? ""}
        </span>
      ),
    },
  ];
  if (showCost) {
    columns.push({
      key: "costPrice",
      label: "متوسط التكلفة",
      render: (row) => <span dir="ltr">{formatMoney4(row.costPrice)}</span>,
    });
  }

  return (
    <SectionCard title="البضاعة على العربية">
      <p className="mb-3 text-sm text-slate-500">
        مخزن العربية: <bdi>{vehicle.warehouse?.name ?? "-"}</bdi>
      </p>
      {stock.length === 0 ? (
        <p className="text-sm text-slate-500">مفيش بضاعة على العربية دلوقتي.</p>
      ) : (
        <DataTable
          columns={columns}
          rows={stock}
          dense
          renderActions={
            canOpenItemCard
              ? (row) => (
                  <ItemCardButton
                    productId={row.productId}
                    warehouseId={vehicle.warehouseId}
                    label={`كارت الصنف — ${row.product?.name ?? ""}`}
                  />
                )
              : undefined
          }
        />
      )}
    </SectionCard>
  );
}

export default VehicleStockCard;
