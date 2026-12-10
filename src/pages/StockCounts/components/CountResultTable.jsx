// The result of a POSTED count (read only): one row per line, in the server's order.
//   # · الصنف · الكمية في البرنامج (وقت الفتح) · الكمية الفعلية ("لم يُعد") · الفرق (the server's, against the balance
//   at posting) · تكلفة القطعة (the average at posting) · كارت الصنف (counted lines only: they have an ADJUSTMENT)
// Same search + filter toolbar as the DRAFT sheet.
// Props: count (the posted count), primaryUnits (Map productId → unit name), defaultSymbol (stock costs are in it).
// Without cost.view (canViewCost) the server leaves unitCost out: no "تكلفة القطعة" column.
import { useState } from "react";
import SectionCard from "../../../components/documents/SectionCard";
import DataTable from "../../../components/ui/DataTable";
import EmptyState from "../../../components/ui/EmptyState";
import ItemCardButton from "../../../components/ui/ItemCardButton";
import StackedCell from "../../../components/ui/StackedCell";
import useSessionUser from "../../../hooks/useSessionUser";
import { canOpenPage } from "../../../routes/pagePermissions";
import { canViewCost } from "../../../utils/permissions";
import { formatMoney4, formatNumber, formatQuantity } from "../../../utils/format";
import { POSTED_FILTERS, filterLines } from "../countForm";
import DifferenceText from "./DifferenceText";
import SheetToolbar from "./SheetToolbar";

function CountResultTable({ count, primaryUnits, defaultSymbol }) {
  // "كارت الصنف" of each line: no column when the item card is refused (Week 5).
  const user = useSessionUser();
  const canOpenItemCard = canOpenPage(user, "/item-card");
  const showCost = canViewCost(user);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("");
  const rows = filterLines(count.lines, search, filter, true).map(({ line, index }) => ({ id: line.id, line, index }));

  function quantity(value, line) {
    return (
      <span className="whitespace-nowrap">
        <span dir="ltr">{formatQuantity(value)}</span> {primaryUnits.get(line.productId) ?? ""}
      </span>
    );
  }

  const allColumns = [
    { key: "number", label: "#", render: (row) => formatNumber(row.index + 1) },
    {
      key: "product",
      label: "الصنف",
      render: ({ line }) => (
        <StackedCell
          main={<span className="block max-w-56 whitespace-normal">{line.product?.name ?? "-"}</span>}
          sub={<span dir="ltr">{line.product?.code}</span>}
        />
      ),
    },
    {
      key: "systemQuantity",
      label: (
        <span className="block">
          الكمية في البرنامج
          <span className="block text-xs font-normal text-slate-500">وقت الفتح</span>
        </span>
      ),
      render: ({ line }) => quantity(line.systemQuantity, line),
    },
    {
      key: "counted",
      label: "الكمية الفعلية",
      render: ({ line }) =>
        line.countedQuantity === null ? <span className="text-slate-400">لم يُعد</span> : quantity(line.countedQuantity, line),
    },
    { key: "difference", label: "الفرق", render: ({ line }) => <DifferenceText value={line.difference} /> },
    {
      key: "unitCost",
      label: "تكلفة القطعة",
      render: ({ line }) =>
        line.unitCost === null ? (
          <span className="text-slate-400">—</span>
        ) : (
          <span className="whitespace-nowrap">
            <span dir="ltr">{formatMoney4(line.unitCost)}</span> {defaultSymbol}
          </span>
        ),
    },
  ];
  const columns = showCost ? allColumns : allColumns.filter((column) => column.key !== "unitCost");

  function renderActions({ line }) {
    if (line.countedQuantity === null) return null;
    return (
      <ItemCardButton
        productId={line.productId}
        warehouseId={count.warehouseId}
        label={`كارت الصنف — ${line.product?.name ?? ""}`}
      />
    );
  }

  return (
    <SectionCard title="نتيجة الجرد">
      <SheetToolbar
        search={search}
        onSearchChange={setSearch}
        filter={filter}
        onFilterChange={setFilter}
        filters={POSTED_FILTERS}
        shown={rows.length}
        total={count.lines.length}
      />
      {rows.length === 0 ? (
        <EmptyState message="لا توجد أصناف تطابق البحث" />
      ) : (
        <DataTable
          columns={columns}
          rows={rows}
          renderActions={canOpenItemCard ? renderActions : undefined}
          actionsLabel="كارت الصنف"
        />
      )}
    </SectionCard>
  );
}

export default CountResultTable;
