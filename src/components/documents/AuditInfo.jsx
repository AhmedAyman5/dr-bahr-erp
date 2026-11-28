// Who did what on a document (InfoItems of its details): أنشأه · آخر تعديل, then رحّله (posted) and ألغاه (cancelled)
// when the document has them. feminine = a فاتورة: أنشأها · رحّلها · ألغاها.
// Usage (inside an InfoGrid, before ملاحظات): <AuditInfo doc={invoice} feminine />
import { formatDateTime } from "../../utils/format";
import { InfoItem } from "./InfoGrid";

// "admin — 26 نوفمبر 2026 في 7:34 م". <bdi> keeps a Latin username and the date's digits in their own order
// (without it the RTL text shows "26 — admin نوفمبر ...").
function renderUserAndDate(user, date) {
  return (
    <>
      <bdi>{user?.username ?? "-"}</bdi> — <bdi>{formatDateTime(date)}</bdi>
    </>
  );
}

function AuditInfo({ doc, feminine = false }) {
  return (
    <>
      <InfoItem label={feminine ? "أنشأها" : "أنشأه"}>{renderUserAndDate(doc.createdByUser, doc.createdDate)}</InfoItem>
      <InfoItem label="آخر تعديل">
        {doc.modifiedByUser ? renderUserAndDate(doc.modifiedByUser, doc.modifiedDate) : "—"}
      </InfoItem>
      {doc.postedByUser && (
        <InfoItem label={feminine ? "رحّلها" : "رحّله"}>{renderUserAndDate(doc.postedByUser, doc.postedDate)}</InfoItem>
      )}
      {doc.cancelledByUser && (
        <InfoItem label={feminine ? "ألغاها" : "ألغاه"}>
          {renderUserAndDate(doc.cancelledByUser, doc.cancelledDate)}
        </InfoItem>
      )}
    </>
  );
}

export default AuditInfo;
