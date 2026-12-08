// The two lists at the end of the daily report, in the server's order:
//   "آجل النهارده"   — the day's CREDIT sales invoices (each → its details page).
//   "مستندات اليوم"  — the day's POSTED SI SR PI PR RV PV (each number → its details page: SourceDocumentLink).
// A page the user may not open → the number as plain text (PageLink).
import AmountCell from "../../../components/ui/AmountCell";
import DataTable from "../../../components/ui/DataTable";
import PageLink from "../../../components/ui/PageLink";
import SourceDocumentLink from "../../../components/ui/SourceDocumentLink";
import SectionCard from "../../../components/documents/SectionCard";
import { documentTypeLabel } from "../dailyReportRows";

const CREDIT_COLUMNS = [
  {
    key: "code",
    label: "الفاتورة",
    render: (row) => (
      <PageLink to={`/sales-invoices/${row.id}`} dir="ltr">
        {row.code}
      </PageLink>
    ),
  },
  {
    key: "customerName",
    label: "العميل",
    render: (row) => <span className="block max-w-xs whitespace-normal">{row.customerName}</span>,
  },
  { key: "netTotal", label: "الإجمالي", render: (row) => <AmountCell value={row.netTotal} /> },
  { key: "paidAmount", label: "المدفوع", render: (row) => <AmountCell value={row.paidAmount} /> },
  {
    key: "remainingAmount",
    label: "المتبقي",
    render: (row) => (
      <span className="font-semibold">
        <AmountCell value={row.remainingAmount} />
      </span>
    ),
  },
];

const DOCUMENT_COLUMNS = [
  { key: "type", label: "النوع", render: (row) => documentTypeLabel(row.type) },
  {
    key: "code",
    label: "الرقم",
    render: (row) => (
      <span className="whitespace-nowrap">
        <SourceDocumentLink movement={{ sourceType: row.type, sourceId: row.id, sourceCode: row.code }} />
      </span>
    ),
  },
  { key: "createdBy", label: "أنشأه", render: (row) => <bdi dir="ltr">{row.createdBy}</bdi> },
  { key: "amount", label: "المبلغ", render: (row) => <AmountCell value={row.amount} /> },
];

function EmptyText({ children }) {
  return <p className="text-sm text-slate-500">{children}</p>;
}

function DailyTables({ newCredit, documents }) {
  return (
    <>
      <SectionCard title="آجل النهارده">
        {newCredit.length === 0 ? (
          <EmptyText>مفيش فواتير آجل النهارده</EmptyText>
        ) : (
          <DataTable columns={CREDIT_COLUMNS} rows={newCredit} />
        )}
      </SectionCard>
      <SectionCard title="مستندات اليوم">
        {documents.length === 0 ? (
          <EmptyText>مفيش مستندات مُرحّلة في اليوم ده</EmptyText>
        ) : (
          <DataTable columns={DOCUMENT_COLUMNS} rows={documents} />
        )}
      </SectionCard>
    </>
  );
}

export default DailyTables;
