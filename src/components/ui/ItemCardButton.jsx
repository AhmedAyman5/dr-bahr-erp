// The "كارت الصنف" icon button of a table row: opens the item card of one product in one warehouse
// (/item-card?product=<id>&inventory=<id>). label = its aria-label, naming the row.
// Usage:
//   renderActions={(line, index) => (
//     <ItemCardButton productId={line.productId} warehouseId={invoice.warehouseId} label={`كارت الصنف — البند ${index + 1}`} />
//   )}
import { ClipboardList } from "lucide-react";
import Button from "./Button";

function ItemCardButton({ productId, warehouseId, label }) {
  return (
    <Button
      variant="ghost"
      className="px-2"
      to={`/item-card?product=${productId}&inventory=${warehouseId}`}
      title="كارت الصنف"
      aria-label={label}
    >
      <ClipboardList size={16} />
    </Button>
  );
}

export default ItemCardButton;
