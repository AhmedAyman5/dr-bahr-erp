// The read-only fields of a document's details ("المورد", "تاريخ الفاتورة", ...): label above, value under it.
// InfoGrid = the 1 / 2 / 3 column grid; InfoItem = one field (wide → a whole row, e.g. ملاحظات).
// Usage:
//   <InfoGrid>
//     <InfoItem label="الفرع">{invoice.branch?.name ?? "-"}</InfoItem>
//     <AuditInfo doc={invoice} feminine />
//     <InfoItem label="ملاحظات" wide>...</InfoItem>
//   </InfoGrid>
// InfoItem alone works in another <dl> grid too (the "من الفاتورة" box of a linked return).
export function InfoGrid({ children }) {
  return <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">{children}</dl>;
}

export function InfoItem({ label, children, wide = false }) {
  return (
    <div className={wide ? "sm:col-span-2 lg:col-span-3" : ""}>
      <dt className="text-xs font-medium text-slate-500">{label}</dt>
      <dd className="mt-0.5 text-sm text-slate-900">{children}</dd>
    </div>
  );
}
