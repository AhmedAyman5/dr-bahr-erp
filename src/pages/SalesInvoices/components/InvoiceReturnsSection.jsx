// "المرتجعات" under a posted / cancelled sales invoice: its returns (invoice.salesReturns, any status), the number
// opens the return, + "عرض في قائمة المرتجعات" (/sales-returns?invoice=<id>). A DRAFT invoice shows nothing.
import { Undo2 } from "lucide-react";
import CardTitle from "../../../components/ui/CardTitle";
import DataTable from "../../../components/ui/DataTable";
import PageLink from "../../../components/ui/PageLink";
import StatusBadge from "../../../components/ui/StatusBadge";
import { formatDay, formatMoney } from "../../../utils/format";

const RETURN_COLUMNS = [
  {
    key: "code",
    label: "رقم المرتجع",
    render: (row) => (
      <PageLink to={`/sales-returns/${row.id}`} dir="ltr" className="font-medium text-primary hover:underline">
        {row.code}
      </PageLink>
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
    <section className="mt-4 rounded-card border border-surface-border bg-surface shadow-card p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <CardTitle icon={Undo2}>المرتجعات</CardTitle>
        {returns.length > 0 && (
          <PageLink to={`/sales-returns?invoice=${invoice.id}`} className="text-sm font-medium text-primary hover:underline" fallback={null}>
            عرض في قائمة المرتجعات
          </PageLink>
        )}
      </div>
      {returns.length === 0 ? (
        <p className="text-sm text-slate-500">لا توجد مرتجعات على هذه الفاتورة</p>
      ) : (
        <DataTable columns={RETURN_COLUMNS} rows={returns} />
      )}
    </section>
  );
}

export default InvoiceReturnsSection;
