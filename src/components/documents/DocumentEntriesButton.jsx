// "عرض القيد" of a document's details (week4flow §6.4 / 11.4): opens the journal entries list filtered on this
// document (/journal-entries?sourceType=SI&sourceCode=SI-2026-000003). A POSTED document has ONE entry ("عرض القيد");
// a CANCELLED one has its entry + the reversing entry ("عرض القيود"). A DRAFT has none → nothing is shown.
// Usage (in the details header, after DocumentActions):
//   <DocumentEntriesButton sourceType="SI" document={invoice} />   // document: { code, status }
import { BookOpenText } from "lucide-react";
import Button from "../ui/Button";

function DocumentEntriesButton({ sourceType, document }) {
  if (document.status !== "POSTED" && document.status !== "CANCELLED") return null;
  const params = new URLSearchParams({ sourceType, sourceCode: document.code });
  return (
    <Button variant="secondary" to={`/journal-entries?${params}`} title="القيود المحاسبية لهذا المستند">
      <BookOpenText size={16} />
      {document.status === "CANCELLED" ? "عرض القيود" : "عرض القيد"}
    </Button>
  );
}

export default DocumentEntriesButton;
