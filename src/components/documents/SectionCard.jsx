// A white card with a title: the sections of a document page ("بيانات الفاتورة", "البنود", ...), in the form and in
// the details. Usage: <SectionCard title="البنود"><DataTable ... /></SectionCard>
function SectionCard({ title, children }) {
  return (
    <section className="mb-4 rounded-card border border-surface-border bg-surface shadow-card p-4">
      <h2 className="mb-3 text-base font-semibold text-slate-900">{title}</h2>
      {children}
    </section>
  );
}

export default SectionCard;
