// «العهدة» of a vehicle day (summary.custody, vehicle-days.txt "The summary"): رصيد أول (opening, before the day) +
// every custody line of the day in the order of the entries (داخل / خارج, its document number) + «المفروض معاه»
// (expected, big) = what the driver should hand in. The day's own settlement is not in the lines. A closed day:
// expected = the stored expectedAmount. Every number is the server's.
// A line has no document id (only sourceType + sourceCode): a sale / return of the day takes its id from the summary
// (a link to the document); the others open their journal entry (/journal-entries?sourceType=&sourceCode=).
import SectionCard from "../../../components/documents/SectionCard";
import AmountCell from "../../../components/ui/AmountCell";
import DataTable from "../../../components/ui/DataTable";
import PageLink from "../../../components/ui/PageLink";
import SourceDocumentLink from "../../../components/ui/SourceDocumentLink";
import { formatMoney } from "../../../utils/format";
import { toCents } from "../dayForm";

// The document types with a journal entry (the entries list filters on them).
const ENTRY_SOURCES = ["PI", "PR", "SI", "SR", "ST", "SC", "RV", "PV", "VX", "VD"];

function findDocumentId(line, summary) {
  if (line.sourceType === "SI") return summary.sales?.invoices?.find((item) => item.code === line.sourceCode)?.id;
  if (line.sourceType === "SR") return summary.returns?.returns?.find((item) => item.code === line.sourceCode)?.id;
  return undefined;
}

function LineDocument({ line, summary }) {
  const id = findDocumentId(line, summary);
  if (id) return <SourceDocumentLink movement={{ sourceType: line.sourceType, sourceId: id, sourceCode: line.sourceCode }} />;
  if (!line.sourceCode) return "-";
  if (!ENTRY_SOURCES.includes(line.sourceType)) return <span dir="ltr">{line.sourceCode}</span>;
  const params = new URLSearchParams({ sourceType: line.sourceType, sourceCode: line.sourceCode });
  return (
    <PageLink to={`/journal-entries?${params}`} dir="ltr" title="عرض القيد">
      {line.sourceCode}
    </PageLink>
  );
}

function CustodyCard({ summary }) {
  const custody = summary.custody;
  const expectedCents = toCents(custody.expected);
  const columns = [
    { key: "document", label: "المستند", render: (row) => (row.total ? "" : <LineDocument line={row} summary={summary} />) },
    {
      key: "description",
      label: "البيان",
      render: (row) => <span className="block max-w-72 whitespace-normal">{row.description}</span>,
    },
    { key: "in", label: "داخل", render: (row) => <AmountCell value={row.in} blankZero total={row.total} /> },
    { key: "out", label: "خارج", render: (row) => <AmountCell value={row.out} blankZero total={row.total} /> },
  ];
  const rows = [
    ...custody.lines.map((line, index) => ({ ...line, rowId: `line-${index}` })),
    { rowId: "total", total: true, description: "الإجمالي", in: custody.in, out: custody.out },
  ];

  return (
    <SectionCard title="العهدة">
      <p className="mb-3 text-sm text-slate-700">
        رصيد أول (قبل اليوم):{" "}
        <span dir="ltr" className="font-semibold">
          {formatMoney(custody.opening)}
        </span>
      </p>
      <DataTable
        columns={columns}
        rows={rows}
        rowKey="rowId"
        dense
        rowClassName={(row) => (row.total ? "bg-slate-50 font-semibold" : "")}
      />
      {custody.lines.length === 0 && <p className="mt-2 text-sm text-slate-500">مفيش حركة على العهدة في اليوم ده لسه.</p>}
      <div className="mt-4 flex flex-wrap items-baseline justify-between gap-2 rounded-lg border border-primary bg-primary-soft p-4">
        <span className="text-base font-semibold text-primary">المفروض معاه</span>
        <span dir="ltr" className={`text-3xl font-bold ${expectedCents < 0 ? "text-amber-700" : "text-primary"}`}>
          {formatMoney(custody.expected)}
        </span>
        {expectedCents < 0 && (
          <p className="w-full text-sm text-amber-700">العهدة بالسالب: السواق دفع من جيبه، والمبلغ ده هيترد له عند القفل.</p>
        )}
      </div>
    </SectionCard>
  );
}

export default CustodyCard;
