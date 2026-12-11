// The small amber «تالف» badge of Week 8 (FRONTEND_WEEK8_READ_FIRST 0.6 / 0.8): the damaged-goods warehouse
// (مخزن التالف, isDamaged) in the warehouses list, and a sales return whose goods came back damaged (condition DAMAGED).
// Usage: {warehouse.isDamaged && <DamagedBadge title="مخزن التالف بتاع الفرع" />}
function DamagedBadge({ title }) {
  return (
    <span
      title={title}
      className="inline-block whitespace-nowrap rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700"
    >
      تالف
    </span>
  );
}

export default DamagedBadge;
