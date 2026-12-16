// Week 10 (FRONTEND_WEEK10_READ_FIRST 0.7 + PART 4): «مصاريف الشراء» under the totals of a POSTED / CANCELLED purchase
// invoice = the header landedCost (the POSTED purchase costs of the invoice, in the default currency). A box of its
// own, NOT a TotalsBox row: it is never added to the invoice total (the supplier is still owed netTotal; the costs
// were paid to others). The amount links to the «مصاريف الشراء» section (purchase-costs.view; else plain text).
// Shown only with cost.view and hasLandedCost (utils/documentPrint.js: the print follows the same rule).
import useSessionUser from "../../../hooks/useSessionUser";
import { LANDED_TEXTS, hasLandedCost } from "../../../utils/documentPrint";
import { formatMoney } from "../../../utils/format";
import { canViewCost, hasPermission } from "../../../utils/permissions";
import { CostsSectionLink } from "./InvoiceCostsSection";

function InvoiceLandedCost({ invoice, defaultSymbol }) {
  const user = useSessionUser();
  if (!canViewCost(user) || !hasLandedCost(invoice)) return null;
  const amount = (
    <>
      <span dir="ltr">{formatMoney(invoice.landedCost)}</span> {defaultSymbol}
    </>
  );
  return (
    <div
      className="ms-auto mt-3 w-full max-w-sm rounded-card border border-surface-border bg-surface shadow-card p-4"
      role="group"
      aria-label={LANDED_TEXTS.total}
    >
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="text-slate-700">{LANDED_TEXTS.total}</span>
        {hasPermission(user, "purchase-costs.view") ? (
          <CostsSectionLink className="font-semibold text-primary hover:underline">{amount}</CostsSectionLink>
        ) : (
          <span className="font-semibold text-slate-900">{amount}</span>
        )}
      </div>
      <p className="mt-1 text-xs text-slate-500">{LANDED_TEXTS.notOwed}</p>
    </div>
  );
}

export default InvoiceLandedCost;
