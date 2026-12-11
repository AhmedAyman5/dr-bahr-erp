// The "بيانات الإذن" card of a scrap note's details: number, date, branch, warehouse (+ «تالف»), the lines count, the
// journal entry, who did what and the notes. The costs are per line (ScrapLinesCard, cost.view only): the server sends
// no header total, and the frontend never adds one up (the entry holds the total).
import AuditInfo from "../../../components/documents/AuditInfo";
import { InfoGrid, InfoItem } from "../../../components/documents/InfoGrid";
import SectionCard from "../../../components/documents/SectionCard";
import DamagedBadge from "../../../components/ui/DamagedBadge";
import PageLink from "../../../components/ui/PageLink";
import { formatCount, formatDay } from "../../../utils/format";

const LINK_CLASSES = "rounded font-medium text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-primary/40";

function ScrapNoteInfo({ note }) {
  return (
    <SectionCard title="بيانات الإذن">
      <InfoGrid>
        <InfoItem label="رقم الإذن">
          <span dir="ltr">{note.code}</span>
        </InfoItem>
        <InfoItem label="التاريخ">{formatDay(note.scrapDate)}</InfoItem>
        <InfoItem label="الفرع">{note.branch?.name ?? "-"}</InfoItem>
        <InfoItem label="المخزن">
          <span className="inline-flex flex-wrap items-center gap-2">
            {note.warehouse?.name ?? "-"}
            {note.warehouse?.isDamaged && <DamagedBadge title="مخزن التالف بتاع الفرع" />}
          </span>
        </InfoItem>
        <InfoItem label="عدد الأصناف">{formatCount(note.lines.length, "صنف", "أصناف")}</InfoItem>
        <InfoItem label="القيد">
          {note.journalEntry ? (
            <PageLink to={`/journal-entries/${note.journalEntry.id}`} dir="ltr" className={LINK_CLASSES}>
              {note.journalEntry.code}
            </PageLink>
          ) : (
            <span className="text-slate-500">يُنشأ عند الترحيل</span>
          )}
        </InfoItem>
        <AuditInfo doc={note} />
        <InfoItem label="ملاحظات" wide>
          <span className="whitespace-pre-line">{note.notes || "-"}</span>
        </InfoItem>
      </InfoGrid>
    </SectionCard>
  );
}

export default ScrapNoteInfo;
