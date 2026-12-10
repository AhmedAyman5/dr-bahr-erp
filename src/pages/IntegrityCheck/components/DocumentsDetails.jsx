// DOCUMENTS_HAVE_ENTRIES: the 3 counters + the problems the server listed (at most 50; problemCount is exact):
// the document type · its number (→ the document) · its status · "المستند ليس له قيد صحيح" and, under it, the server's
// own `problem` text as a technical detail (English, shown as it is: never translated by parsing it).
import SourceDocumentLink from "../../../components/ui/SourceDocumentLink";
import StatusBadge from "../../../components/ui/StatusBadge";
import { formatCount, formatNumber } from "../../../utils/format";
import { JOURNAL_SOURCES, getLabel } from "../../../utils/labels";
import { DetailRows } from "./DetailRows";

function DocumentsDetails({ details }) {
  const problems = details.problems ?? [];
  return (
    <div className="space-y-3">
      <DetailRows
        rows={[
          { label: "عدد المستندات المفحوصة", value: formatNumber(details.documents) },
          { label: "مستندات بدون قيد عن قصد (مبالغها صفر)", value: formatNumber(details.noEntryOnPurpose) },
          { label: "مشاكل", value: formatNumber(details.problemCount) },
        ]}
      />
      {problems.length > 0 && (
        <ul className="max-h-96 divide-y divide-slate-200 overflow-y-auto rounded-lg border border-slate-200">
          {problems.map((item) => (
            <li key={`${item.type}-${item.id}`} className="px-3 py-2 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-slate-700">{getLabel(JOURNAL_SOURCES, item.type)}</span>
                <SourceDocumentLink movement={{ sourceType: item.type, sourceId: item.id, sourceCode: item.code }} />
                <StatusBadge status={item.status} />
                <span className="text-red-700">المستند ليس له قيد صحيح</span>
              </div>
              <p dir="ltr" className="mt-1 text-start text-xs text-slate-500">
                {item.problem}
              </p>
            </li>
          ))}
        </ul>
      )}
      {details.problemCount > problems.length && (
        <p className="text-xs text-slate-500">
          يظهر أول {formatCount(problems.length, "مستند", "مستندات")} فقط من {formatNumber(details.problemCount)}
        </p>
      )}
    </div>
  );
}

export default DocumentsDetails;
