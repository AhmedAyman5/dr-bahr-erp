// "الخزن والبنوك" of the daily report: one card per cash account of the answer (the server's order: by code), with
// رصيد أول اليوم · داخل · خارج · رصيد آخر اليوم (the server's numbers: a negative one keeps its minus, ltr) and the
// day's lines in an open "حركات اليوم (N)" section. No total of all the cash boxes (the server sends none).
// A line's entry → the journal entries filtered by its document (when it has one); a MANUAL entry stays plain text.
import { Wallet } from "lucide-react";
import AmountCell from "../../../components/ui/AmountCell";
import CardTitle from "../../../components/ui/CardTitle";
import CollapsibleSection from "../../../components/ui/CollapsibleSection";
import DataTable from "../../../components/ui/DataTable";
import EmptyState from "../../../components/ui/EmptyState";
import PageLink from "../../../components/ui/PageLink";
import SectionCard from "../../../components/documents/SectionCard";
import { formatMoney, formatNumber } from "../../../utils/format";
import { lineDocumentText } from "../dailyReportRows";

function entryLink(line) {
  if (!line.sourceCode) return <span dir="ltr">{line.entryCode}</span>;
  const query = new URLSearchParams({ sourceType: line.sourceType, sourceCode: line.sourceCode });
  return (
    <PageLink to={`/journal-entries?${query}`} dir="ltr">
      {line.entryCode}
    </PageLink>
  );
}

const LINE_COLUMNS = [
  { key: "entryCode", label: "رقم القيد", render: (line) => <span className="whitespace-nowrap">{entryLink(line)}</span> },
  {
    key: "document",
    label: "المستند",
    render: (line) => {
      const text = lineDocumentText(line);
      return text === line.sourceCode ? (
        <span dir="ltr" className="whitespace-nowrap">
          {text}
        </span>
      ) : (
        text
      );
    },
  },
  {
    key: "description",
    label: "البيان",
    render: (line) => <span className="block max-w-md whitespace-normal">{line.description}</span>,
  },
  { key: "cashIn", label: "داخل", render: (line) => <AmountCell value={line.cashIn} blankZero /> },
  { key: "cashOut", label: "خارج", render: (line) => <AmountCell value={line.cashOut} blankZero /> },
];

function Figure({ label, value, strong = false }) {
  return (
    <div>
      <p className="text-xs text-slate-500">{label}</p>
      <p className={`mt-0.5 text-lg text-slate-900 ${strong ? "font-bold" : "font-medium"}`}>
        <span dir="ltr">{formatMoney(value)}</span>
      </p>
    </div>
  );
}

function CashAccountCard({ account }) {
  // Lines have no id: the position in the server's order is their key.
  const lines = account.lines.map((line, index) => ({ ...line, rowId: index }));
  return (
    <SectionCard
      title={
        <>
          {account.name} (<bdi dir="ltr">{account.code}</bdi>)
        </>
      }
    >
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Figure label="رصيد أول اليوم" value={account.openingBalance} />
        <Figure label="داخل" value={account.cashIn} />
        <Figure label="خارج" value={account.cashOut} />
        <Figure label="رصيد آخر اليوم" value={account.closingBalance} strong />
      </div>
      <div className="mt-4">
        {lines.length === 0 ? (
          <p className="text-sm text-slate-500">مفيش حركة في اليوم ده</p>
        ) : (
          <CollapsibleSection title={`حركات اليوم (${formatNumber(lines.length)})`} defaultOpen>
            <DataTable columns={LINE_COLUMNS} rows={lines} rowKey="rowId" dense />
          </CollapsibleSection>
        )}
      </div>
    </SectionCard>
  );
}

function CashAccounts({ cash }) {
  return (
    <section className="mb-6">
      <CardTitle icon={Wallet} className="mb-3">
        الخزن والبنوك
      </CardTitle>
      {cash.length === 0 ? (
        <EmptyState message="مفيش خزن اتحركت أو ليها رصيد في اليوم ده" />
      ) : (
        cash.map((account) => <CashAccountCard key={account.accountId} account={account} />)
      )}
    </section>
  );
}

export default CashAccounts;
