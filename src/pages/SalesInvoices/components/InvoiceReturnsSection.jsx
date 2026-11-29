// "المرتجعات" under a posted / cancelled sales invoice: its returns (invoice.salesReturns, any status).
// A DRAFT invoice shows nothing. The return numbers are plain text for now: they become links (and
// "عرض في قائمة المرتجعات" is added) when the sales returns page exists.
import DataTable from "../../../components/ui/DataTable";
import StatusBadge from "../../../components/ui/StatusBadge";
import { formatDay, formatMoney } from "../../../utils/format";

const RETURN_COLUMNS = [
  {
    key: "code",
    label: "رقم المرتجع",
    render: (row) => (
      <span dir="ltr" className="font-medium">
        {row.code}
      </span>
    ),
  },
  { key: "returnDate", label: "التاريخ", render: (row) => formatDay(row.returnDate) },
  { key: "status", label: "الحالة", render: (row) => <StatusBadge status={row.status} /> },
  {
    key: "netTotal",
    label: "الصافي",
    render: (row) => (
      <span dir="ltr" className="font-semibold">
        {formatMoney(row.netTotal)}
      </span>
    ),
  },
];

function InvoiceReturnsSection({ invoice }) {
  if (invoice.status === "DRAFT") return null;
  const returns = invoice.salesReturns ?? [];
  return (
    <section className="mt-4 rounded-lg border border-slate-200 bg-white p-4">
      <h2 className="mb-3 text-base font-semibold text-slate-900">المرتجعات</h2>
      {returns.length === 0 ? (
        <p className="text-sm text-slate-500">لا توجد مرتجعات على هذه الفاتورة</p>
      ) : (
        <DataTable columns={RETURN_COLUMNS} rows={returns} />
      )}
    </section>
  );
}

export default InvoiceReturnsSection;
