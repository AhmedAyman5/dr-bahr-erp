// The "بيانات التحويل" card of a stock transfer's details: date, the two warehouses (+ branch), the value once posted
// (totalCost, set by the server: the pieces × the source's average), who did what, notes.
// defaultSymbol = the default currency's symbol (stock costs are always in it).
// Without cost.view (canViewCost) the server leaves totalCost out: no "قيمة التحويل".
import AuditInfo from "../../../components/documents/AuditInfo";
import { InfoGrid, InfoItem } from "../../../components/documents/InfoGrid";
import SectionCard from "../../../components/documents/SectionCard";
import StackedCell from "../../../components/ui/StackedCell";
import useSessionUser from "../../../hooks/useSessionUser";
import { formatDay, formatMoney } from "../../../utils/format";
import { canViewCost } from "../../../utils/permissions";

function TransferInfo({ transfer, defaultSymbol }) {
  const showCost = canViewCost(useSessionUser());
  return (
    <SectionCard title="بيانات التحويل">
      <InfoGrid>
        <InfoItem label="تاريخ التحويل">{formatDay(transfer.transferDate)}</InfoItem>
        <InfoItem label="من مخزن">
          <StackedCell main={transfer.fromWarehouse?.name ?? "-"} sub={transfer.fromWarehouse?.branch?.name} />
        </InfoItem>
        <InfoItem label="إلى مخزن">
          <StackedCell main={transfer.toWarehouse?.name ?? "-"} sub={transfer.toWarehouse?.branch?.name} />
        </InfoItem>
        {showCost && transfer.status !== "DRAFT" && (
          <InfoItem label="قيمة التحويل">
            <span className="font-semibold">
              <span dir="ltr">{formatMoney(transfer.totalCost)}</span> {defaultSymbol}
            </span>
          </InfoItem>
        )}
        <AuditInfo doc={transfer} />
        <InfoItem label="ملاحظات" wide>
          <span className="whitespace-pre-line">{transfer.notes || "—"}</span>
        </InfoItem>
      </InfoGrid>
    </SectionCard>
  );
}

export default TransferInfo;
