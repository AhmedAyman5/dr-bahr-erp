// «في الضمان» (green) / «برا الضمان» (gray) of a maintenance order: the server's underWarranty (never computed here).
// Used by the list and the details header.
function WarrantyBadge({ underWarranty }) {
  const classes = underWarranty
    ? "border-green-200 bg-green-50 text-green-700"
    : "border-slate-200 bg-slate-100 text-slate-700";
  return (
    <span className={`inline-block whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium ${classes}`}>
      {underWarranty ? "في الضمان" : "برا الضمان"}
    </span>
  );
}

export default WarrantyBadge;
