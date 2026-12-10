// «البضاعة» of a vehicle day (summary.loads / unloads / counts / vanStock): the POSTED transfers into the van's
// warehouse (التحميل) and out of it (التفريغ), the counts of the day (only their lines with a difference), and what
// is on the van NOW (على العربية دلوقتي — not on that date). Quantities in the product's primary unit. No cost here.
import SectionCard from "../../../components/documents/SectionCard";
import SourceDocumentLink from "../../../components/ui/SourceDocumentLink";
import { formatQuantity } from "../../../utils/format";

// "معجون نعناع 20 · فرشة 36"
function ProductLines({ lines, valueKey, signed = false }) {
  return (
    <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-700">
      {lines.map((line) => {
        const value = Number(line[valueKey]);
        const color = signed ? (value < 0 ? "text-red-700" : "text-green-700") : "";
        return (
          <li key={line.product.id}>
            {line.product.name}{" "}
            <span dir="ltr" className={`font-semibold ${color}`}>
              {signed && value > 0 ? "+" : ""}
              {formatQuantity(line[valueKey])}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

// One block: a title + its documents (each: its number → the document, then its product lines).
function DocumentsBlock({ title, documents, sourceType, valueKey, signed, emptyText }) {
  return (
    <div className="mb-4">
      <h3 className="text-sm font-semibold text-slate-700">{title}</h3>
      {documents.length === 0 ? (
        <p className="mt-1 text-sm text-slate-500">{emptyText}</p>
      ) : (
        documents.map((document) => (
          <div key={document.id} className="mt-2">
            <SourceDocumentLink movement={{ sourceType, sourceId: document.id, sourceCode: document.code }} />
            {document.lines.length > 0 ? (
              <ProductLines lines={document.lines} valueKey={valueKey} signed={signed} />
            ) : (
              <p className="mt-1 text-sm text-slate-500">مفيش فرق في الجرد</p>
            )}
          </div>
        ))
      )}
    </div>
  );
}

function GoodsCard({ summary }) {
  return (
    <SectionCard title="البضاعة">
      <DocumentsBlock
        title="التحميل"
        documents={summary.loads}
        sourceType="ST"
        valueKey="quantity"
        emptyText="مفيش تحميل في اليوم ده."
      />
      <DocumentsBlock
        title="التفريغ"
        documents={summary.unloads}
        sourceType="ST"
        valueKey="quantity"
        emptyText="مفيش تفريغ في اليوم ده."
      />
      <DocumentsBlock
        title="الجرد (الفروق بس)"
        documents={summary.counts}
        sourceType="SC"
        valueKey="difference"
        signed
        emptyText="مفيش جرد للعربية في اليوم ده."
      />
      <h3 className="text-sm font-semibold text-slate-700">على العربية دلوقتي</h3>
      {summary.vanStock.length === 0 ? (
        <p className="mt-1 text-sm text-slate-500">العربية فاضية.</p>
      ) : (
        <ProductLines lines={summary.vanStock} valueKey="quantity" />
      )}
    </SectionCard>
  );
}

export default GoodsCard;
