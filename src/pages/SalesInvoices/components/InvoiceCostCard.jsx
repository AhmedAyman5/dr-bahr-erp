// "التكلفة والربح" of a POSTED / CANCELLED sales invoice (never a DRAFT: no cost yet, never on the form).
// Both values come from the server: totalCost is saved on post (the average cost the goods left with), grossProfit
// is computed on every GET = (subTotal − discountValue) × exchangeRate − totalCost, in the default currency.
// It may be negative (selling below cost is allowed): red then, green otherwise. null → "—".
// defaultSymbol = the default currency's symbol.
// Without cost.view (canViewCost) the server leaves totalCost / grossProfit out: the card is not rendered at all.
import { InfoGrid, InfoItem } from "../../../components/documents/InfoGrid";
import SectionCard from "../../../components/documents/SectionCard";
import useSessionUser from "../../../hooks/useSessionUser";
import { formatMoney } from "../../../utils/format";
import { canViewCost } from "../../../utils/permissions";

function InvoiceCostCard({ invoice, defaultSymbol }) {
  const showCost = canViewCost(useSessionUser());
  if (!showCost) return null;
  if (invoice.status !== "POSTED" && invoice.status !== "CANCELLED") return null;
  const profit = invoice.grossProfit;
  const hasProfit = profit !== null && profit !== undefined;
  const profitClass = Number(profit) < 0 ? "text-red-600" : "text-green-700";

  return (
    <div className="mt-4">
      <SectionCard title="التكلفة والربح">
        <InfoGrid>
          <InfoItem label="تكلفة البضاعة المباعة">
            <span className="font-semibold">
              <span dir="ltr">{formatMoney(invoice.totalCost)}</span> {defaultSymbol}
            </span>
          </InfoItem>
          <InfoItem label="مجمل الربح">
            {hasProfit ? (
              <span className={`font-semibold ${profitClass}`}>
                <span dir="ltr">{formatMoney(profit)}</span> {defaultSymbol}
              </span>
            ) : (
              "—"
            )}
          </InfoItem>
        </InfoGrid>
        <p className="mt-3 text-xs text-slate-500">
          مجمل الربح = (الإجمالي − الخصم، بدون الضريبة) − التكلفة، بالعملة الأساسية
        </p>
        {invoice.status === "CANCELLED" && (
          <p className="mt-1 text-xs text-slate-500">أُلغيت الفاتورة ورجعت البضاعة إلى المخزن بنفس تكلفتها</p>
        )}
      </SectionCard>
    </div>
  );
}

export default InvoiceCostCard;
