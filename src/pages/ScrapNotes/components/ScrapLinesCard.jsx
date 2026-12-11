// The "البنود" card of a scrap note's details: the saved lines (read only): الصنف · الوحدة · الكمية (+ "= 24 قطعة") ·
// السبب · المورد المسؤول, then — once posted / cancelled and ONLY with cost.view — «تكلفة القطعة» (the warehouse's
// average at posting) and «التكلفة» (the line's total), both the server's. Without cost.view the server leaves those
// keys out: the columns are not rendered at all (CLAUDE.md §3 Week 5 rule 4).
// A posted / cancelled note: "كارت الصنف" of the line in its warehouse. errorLineIndex: the line of a failed action.
// primaryUnits = Map productId → primary unit name.
import ItemCardButton from "../../../components/ui/ItemCardButton";
import SectionCard from "../../../components/documents/SectionCard";
import DataTable from "../../../components/ui/DataTable";
import PageLink from "../../../components/ui/PageLink";
import StackedCell from "../../../components/ui/StackedCell";
import useSessionUser from "../../../hooks/useSessionUser";
import { canOpenPage } from "../../../routes/pagePermissions";
import { formatMoney, formatMoney4, formatQuantity } from "../../../utils/format";
import { SCRAP_REASONS, getLabel } from "../../../utils/labels";
import { canViewCost } from "../../../utils/permissions";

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

function SupplierName({ supplier }) {
  if (!supplier) return <span className="text-slate-400">—</span>;
  return (
    <PageLink to={`/suppliers/${supplier.id}/statement`} title="كشف حساب المورد">
      {supplier.name}
    </PageLink>
  );
}

function ScrapLinesCard({ note, primaryUnits, errorLineIndex }) {
  const user = useSessionUser();
  const canOpenItemCard = canOpenPage(user, "/item-card");
  const moved = note.status !== "DRAFT";
  const showCost = canViewCost(user) && moved;
  const columns = [
    { key: "number", label: "#", render: (_, index) => <span className="text-slate-500">{index + 1}</span> },
    { key: "product", label: "الصنف", render: renderProduct },
    { key: "unit", label: "الوحدة", render: (line) => line.itemUnit?.name ?? "-" },
    {
      key: "quantity",
      label: "الكمية",
      render: (line) => (
        <StackedCell
          main={<span dir="ltr">{formatQuantity(line.quantity)}</span>}
          sub={
            Number(line.baseQuantity) !== Number(line.quantity)
              ? `= ${formatQuantity(line.baseQuantity)} ${primaryUnits.get(line.productId) || "بالوحدة الأساسية"}`
              : null
          }
        />
      ),
    },
    { key: "reason", label: "السبب", render: (line) => getLabel(SCRAP_REASONS, line.reason) },
    { key: "supplier", label: "المورد المسؤول", render: (line) => <SupplierName supplier={line.supplier} /> },
    ...(showCost
      ? [
          {
            key: "unitCost",
            label: "تكلفة القطعة",
            render: (line) => (
              <span dir="ltr" className="whitespace-nowrap">
                {formatMoney4(line.unitCost)}
              </span>
            ),
          },
          {
            key: "totalCost",
            label: "التكلفة",
            render: (line) => (
              <span dir="ltr" className="whitespace-nowrap font-semibold">
                {formatMoney(line.totalCost)}
              </span>
            ),
          },
        ]
      : []),
  ];

  function renderLineActions(line, index) {
    return (
      <ItemCardButton productId={line.productId} warehouseId={note.warehouseId} label={`كارت الصنف — البند ${index + 1}`} />
    );
  }

  return (
    <SectionCard title="البنود">
      <DataTable
        columns={columns}
        rows={note.lines}
        renderActions={moved && canOpenItemCard ? renderLineActions : undefined}
        rowClassName={(_, index) => (index === errorLineIndex ? "bg-red-50" : "")}
      />
    </SectionCard>
  );
}

export default ScrapLinesCard;
