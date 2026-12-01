// The "بيانات القيد" card of a journal entry's details: number, date, description, branch, the source (a document
// number links to the document) and the reversal links (week4flow §7.2): a reversing entry → "عكس قيد" (the
// original), a CANCELLED entry → "القيد العكسي" (the entry that undid it). Then who did what.
import { Link } from "react-router-dom";
import AuditInfo from "../../../components/documents/AuditInfo";
import { InfoGrid, InfoItem } from "../../../components/documents/InfoGrid";
import SectionCard from "../../../components/documents/SectionCard";
import SourceDocumentLink from "../../../components/ui/SourceDocumentLink";
import { formatDay } from "../../../utils/format";
import { JOURNAL_SOURCES, getLabel } from "../../../utils/labels";

// link = { id, code } of another entry → "JE-2026-000003" as a link to its details.
function EntryLink({ link }) {
  return (
    <Link
      to={`/journal-entries/${link.id}`}
      dir="ltr"
      className="rounded font-medium text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-primary/40"
    >
      {link.code}
    </Link>
  );
}

function EntryInfo({ entry }) {
  return (
    <SectionCard title="بيانات القيد">
      <InfoGrid>
        <InfoItem label="رقم القيد">
          <span dir="ltr">{entry.code}</span>
        </InfoItem>
        <InfoItem label="تاريخ القيد">{formatDay(entry.entryDate)}</InfoItem>
        <InfoItem label="البيان">
          <span className="whitespace-pre-line">{entry.description}</span>
        </InfoItem>
        <InfoItem label="الفرع">{entry.branch?.name ?? "-"}</InfoItem>
        <InfoItem label="المصدر">
          {getLabel(JOURNAL_SOURCES, entry.sourceType)}
          {entry.sourceCode && (
            <>
              {" "}
              <SourceDocumentLink movement={entry} />
            </>
          )}
        </InfoItem>
        {entry.isReversal && entry.reversalOf && (
          <InfoItem label="عكس قيد">
            <EntryLink link={entry.reversalOf} />
          </InfoItem>
        )}
        {entry.status === "CANCELLED" && entry.reversedBy && (
          <InfoItem label="القيد العكسي">
            <EntryLink link={entry.reversedBy} />
          </InfoItem>
        )}
        <AuditInfo doc={entry} />
      </InfoGrid>
    </SectionCard>
  );
}

export default EntryInfo;
