// The "بيانات الجرد" card of a count's sheet: the warehouse (+ branch), the count date, who did what (أنشأه · آخر
// تعديل · رحّله with the posting date and time), notes.
import AuditInfo from "../../../components/documents/AuditInfo";
import { InfoGrid, InfoItem } from "../../../components/documents/InfoGrid";
import SectionCard from "../../../components/documents/SectionCard";
import StackedCell from "../../../components/ui/StackedCell";
import { formatDay } from "../../../utils/format";

function CountInfo({ count }) {
  return (
    <SectionCard title="بيانات الجرد">
      <InfoGrid>
        <InfoItem label="المخزن">
          <StackedCell main={count.warehouse?.name ?? "-"} sub={count.warehouse?.branch?.name} />
        </InfoItem>
        <InfoItem label="تاريخ الجرد">{formatDay(count.countDate)}</InfoItem>
        <AuditInfo doc={count} />
        <InfoItem label="ملاحظات" wide>
          <span className="whitespace-pre-line">{count.notes || "—"}</span>
        </InfoItem>
      </InfoGrid>
    </SectionCard>
  );
}

export default CountInfo;
