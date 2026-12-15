// The "البنود" card of a sales quotation's details: the saved lines (read only), the server's line totals.
import LineDiscountText from "../../../components/documents/LineDiscountText";
import SectionCard from "../../../components/documents/SectionCard";
import LineTaxText from "../../../components/documents/LineTaxText";
import DataTable from "../../../components/ui/DataTable";
import StackedCell from "../../../components/ui/StackedCell";
import { formatMoney4, formatNumber, formatQuantity } from "../../../utils/format";

const LINE_COLUMNS = [
  { key: "number", label: "#", render: (_, index) => <span className="text-slate-500">{index + 1}</span> },
  {
    key: "product",
    label: "الصنف",
    render: (line) => (
      <StackedCell
        main={<span className="block max-w-56 whitespace-normal">{line.product?.name ?? "-"}</span>}
        sub={
          <>
            {line.product?.code}
            {line.notes && <span className="block max-w-56 whitespace-normal">{line.notes}</span>}
          </>
        }
      />
    ),
  },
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
  { key: "quantity", label: "الكمية", render: (line) => <span dir="ltr">{formatQuantity(line.quantity)}</span> },
  { key: "unitPrice", label: "سعر البيع", render: (line) => <span dir="ltr">{formatMoney4(line.unitPrice)}</span> },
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

function QuotationLinesCard({ lines }) {
  return (
    <SectionCard title="البنود">
      <DataTable columns={LINE_COLUMNS} rows={lines} />
    </SectionCard>
  );
}

export default QuotationLinesCard;
