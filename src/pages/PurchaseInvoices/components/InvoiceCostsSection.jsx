// Week 10: «مصاريف الشراء» under a posted / cancelled invoice (purchase-costs.view; nothing for a DRAFT): its purchase
// costs, any status (GET /purchase-costs?purchaseInvoiceId=) — the number opens the document — + «إضافة مصاريف»
// (POSTED, purchase-costs.create: the form with this invoice locked) + «عرض في القائمة» (/purchase-costs?invoice=).
// id="purchase-costs": the invoice cancel refusal ("… POSTED purchase cost(s) …") links here (CostsSectionLink).
import { Plus, Ship } from "lucide-react";
import Button from "../../../components/ui/Button";
import CardTitle from "../../../components/ui/CardTitle";
import DataTable from "../../../components/ui/DataTable";
import PageLink from "../../../components/ui/PageLink";
import StatusBadge from "../../../components/ui/StatusBadge";
import useLoadData from "../../../hooks/useLoadData";
import useSessionUser from "../../../hooks/useSessionUser";
import { formatDay, formatMoney } from "../../../utils/format";
import { hasPermission } from "../../../utils/permissions";
import { getInvoicePurchaseCosts } from "../purchaseInvoicesApi";

const SECTION_ID = "purchase-costs";

const COLUMNS = [
  {
    key: "code",
    label: "الرقم",
    render: (row) => (
      <PageLink to={`/purchase-costs/${row.id}`} dir="ltr" className="font-medium text-primary hover:underline">
        {row.code}
      </PageLink>
    ),
  },
  { key: "costDate", label: "التاريخ", render: (row) => formatDay(row.costDate) },
  {
    key: "totalAmount",
    label: "الإجمالي",
    render: (row) => (
      <span dir="ltr" className="font-semibold">
        {formatMoney(row.totalAmount)}
      </span>
    ),
  },
  { key: "status", label: "الحالة", render: (row) => <StatusBadge status={row.status} /> },
];

// A link-styled button that scrolls to the section (same page): the cancel refusal, the «مصاريف الشراء» total.
export function CostsSectionLink({ children = "عرض مصاريف الشراء", className = "ms-2 font-semibold underline underline-offset-4" }) {
  return (
    <button
      type="button"
      className={className}
      onClick={() => document.getElementById(SECTION_ID)?.scrollIntoView({ behavior: "smooth", block: "start" })}
    >
      {children}
    </button>
  );
}

function CostsList({ invoice }) {
  const { data, loading, error, reload } = useLoadData(() => getInvoicePurchaseCosts(invoice.id), [invoice.id, invoice.status]);
  if (loading) return <p className="text-sm text-slate-500">جارٍ التحميل...</p>;
  if (error) {
    return (
      <p className="text-sm text-red-600">
        {error}{" "}
        <button type="button" className="font-semibold underline" onClick={reload}>
          إعادة المحاولة
        </button>
      </p>
    );
  }
  if (data.length === 0) return <p className="text-sm text-slate-500">مفيش مصاريف شراء على الفاتورة دي</p>;
  return <DataTable columns={COLUMNS} rows={data} />;
}

function InvoiceCostsSection({ invoice }) {
  const user = useSessionUser();
  if (invoice.status === "DRAFT" || !hasPermission(user, "purchase-costs.view")) return null;
  return (
    <section id={SECTION_ID} className="mt-4 scroll-mt-4 rounded-card border border-surface-border bg-surface shadow-card p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <CardTitle icon={Ship}>مصاريف الشراء</CardTitle>
        <div className="flex flex-wrap items-center gap-3">
          <PageLink to={`/purchase-costs?invoice=${invoice.id}`} className="text-sm font-medium text-primary hover:underline" fallback={null}>
            عرض في القائمة
          </PageLink>
          {invoice.status === "POSTED" && (
            <Button variant="secondary" size="sm" to={`/purchase-costs/new?invoice=${invoice.id}`}>
              <Plus size={16} />
              إضافة مصاريف
            </Button>
          )}
        </div>
      </div>
      <CostsList invoice={invoice} />
    </section>
  );
}

export default InvoiceCostsSection;
