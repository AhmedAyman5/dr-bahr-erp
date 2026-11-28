// "مسح الفلاتر" of a filtered list: under the filters (when any filter is set) and in the "لا توجد ... تطابق الفلاتر"
// empty state. Usage: <ClearFiltersButton onClick={clearFilters} />
import { X } from "lucide-react";
import Button from "./Button";

function ClearFiltersButton({ onClick }) {
  return (
    <Button variant="secondary" onClick={onClick}>
      <X size={16} />
      مسح الفلاتر
    </Button>
  );
}

export default ClearFiltersButton;
