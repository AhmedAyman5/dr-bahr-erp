// «المبيعات» of a vehicle day (summary.sales + summary.returns): the POSTED sales invoices / returns of the van's
// warehouse dated on the day. Four numbers (عدد الفواتير · الصافي · المدفوع = on the custody · الباقي على العملاء),
// then each invoice (its number → the invoice) and each return. Every number is the server's (base currency).
import SectionCard from "../../../components/documents/SectionCard";
import AmountCell from "../../../components/ui/AmountCell";
import DataTable from "../../../components/ui/DataTable";
import SourceDocumentLink from "../../../components/ui/SourceDocumentLink";
import { formatCount, formatMoney } from "../../../utils/format";

function Stat({ label, value, money = true }) {
  return (
    <div className="rounded-lg border border-slate-200 p-3">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="mt-0.5 text-lg font-bold text-slate-900">{money ? <span dir="ltr">{formatMoney(value)}</span> : value}</p>
    </div>
  );
}

const INVOICE_COLUMNS = [
  {
    key: "code",
    label: "الفاتورة",
    render: (row) => <SourceDocumentLink movement={{ sourceType: "SI", sourceId: row.id, sourceCode: row.code }} />,
  },
  { key: "customer", label: "العميل", render: (row) => row.customer?.name ?? "-" },
  { key: "netTotal", label: "الصافي", render: (row) => <AmountCell value={row.netTotal} /> },
  { key: "paid", label: "المدفوع", render: (row) => <AmountCell value={row.paid} /> },
];

const RETURN_COLUMNS = [
  {
    key: "code",
    label: "المرتجع",
    render: (row) => <SourceDocumentLink movement={{ sourceType: "SR", sourceId: row.id, sourceCode: row.code }} />,
  },
  { key: "customer", label: "العميل", render: (row) => row.customer?.name ?? "-" },
  { key: "netTotal", label: "الصافي", render: (row) => <AmountCell value={row.netTotal} /> },
  { key: "refund", label: "المردود", render: (row) => <AmountCell value={row.refund} /> },
];

function SalesCard({ summary }) {
  const { sales, returns } = summary;
  return (
    <SectionCard title="المبيعات">
      <div className="mb-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="عدد الفواتير" value={sales.count} money={false} />
        <Stat label="الصافي" value={sales.netTotal} />
        <Stat label="المدفوع (في العهدة)" value={sales.paid} />
        <Stat label="الباقي على العملاء" value={sales.remaining} />
      </div>
      {sales.invoices.length > 0 ? (
        <DataTable columns={INVOICE_COLUMNS} rows={sales.invoices} dense />
      ) : (
        <p className="text-sm text-slate-500">مفيش فواتير بيع مُرحّلة من مخزن العربية في اليوم ده.</p>
      )}
      <h3 className="mb-2 mt-4 text-sm font-semibold text-slate-700">
        المرتجعات: {formatCount(returns.count, "مرتجع", "مرتجعات")}
        {returns.count > 0 && (
          <span className="font-normal text-slate-500">
            {" "}
            · الصافي <span dir="ltr">{formatMoney(returns.netTotal)}</span> · المردود{" "}
            <span dir="ltr">{formatMoney(returns.refund)}</span>
          </span>
        )}
      </h3>
      {returns.returns.length > 0 && <DataTable columns={RETURN_COLUMNS} rows={returns.returns} dense />}
    </SectionCard>
  );
}

export default SalesCard;
