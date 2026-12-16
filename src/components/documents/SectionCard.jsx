// A card with a title: the sections of a document page ("بيانات الفاتورة", "البنود", ...), in the form and in the
// details. Usage: <SectionCard title="البنود"><DataTable ... /></SectionCard>
// The title gets a small colored icon (CardTitle, prompt 103) in the page's section color: the lines cards a list
// icon, the payment card a wallet, the others the page's own icon. `icon` = another one.
import { ListOrdered, Wallet } from "lucide-react";
import CardTitle from "../ui/CardTitle";

// The obvious card kinds, by their exact title.
const TITLE_ICONS = {
  البنود: ListOrdered,
  "سطور القيد": ListOrdered,
  "قطع الغيار": ListOrdered,
  الدفع: Wallet,
};

function SectionCard({ title, icon, children }) {
  return (
    <section className="mb-4 rounded-card border border-surface-border bg-surface shadow-card p-4">
      <CardTitle icon={icon ?? TITLE_ICONS[title]} className="mb-3">
        {title}
      </CardTitle>
      {children}
    </section>
  );
}

export default SectionCard;
