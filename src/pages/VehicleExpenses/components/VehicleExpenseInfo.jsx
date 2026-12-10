// «بيانات المصروف» of a vehicle expense's details: number, date, vehicle (→ its page), type, amount, the type's own
// fields (اللترات / قراية العداد / الصيانة الجاية), how it was paid (اتدفع من → its ledger, or آجل على مورد → his
// statement), driver, branch, رقم الإيصال, the journal entry (a link once posted), who did what, ملاحظات.
import AuditInfo from "../../../components/documents/AuditInfo";
import { InfoGrid, InfoItem } from "../../../components/documents/InfoGrid";
import SectionCard from "../../../components/documents/SectionCard";
import PageLink from "../../../components/ui/PageLink";
import { formatDay, formatMoney, formatNumber } from "../../../utils/format";
import { VEHICLE_EXPENSE_TYPES, getLabel } from "../../../utils/labels";

function Kilometres({ value }) {
  if (value === null || value === undefined) return "-";
  return (
    <span className="whitespace-nowrap">
      <bdi>{formatNumber(value)}</bdi> كم
    </span>
  );
}

function PaidFrom({ expense }) {
  if (expense.supplier) {
    return (
      <>
        <span className="text-slate-500">آجل على مورد: </span>
        <PageLink to={`/suppliers/${expense.supplierId}/statement`} title="كشف الحساب">
          {expense.supplier.name}
        </PageLink>
      </>
    );
  }
  if (!expense.cashAccount) return "-";
  return (
    <PageLink to={`/accounts/${expense.cashAccountId}/ledger`} title="كشف الحساب">
      {expense.cashAccount.code} — {expense.cashAccount.name}
    </PageLink>
  );
}

function VehicleExpenseInfo({ expense }) {
  const isFuel = expense.type === "FUEL";
  const isMaintenance = expense.type === "MAINTENANCE";
  return (
    <SectionCard title="بيانات المصروف">
      <InfoGrid>
        <InfoItem label="رقم المصروف">
          <span dir="ltr">{expense.code}</span>
        </InfoItem>
        <InfoItem label="التاريخ">{formatDay(expense.expenseDate)}</InfoItem>
        <InfoItem label="المبلغ">
          <span dir="ltr" className="text-lg font-bold">
            {formatMoney(expense.amount)}
          </span>
        </InfoItem>
        <InfoItem label="العربية">
          {expense.vehicle ? (
            <PageLink to={`/vehicles/${expense.vehicleId}`}>
              {expense.vehicle.plateNumber} — {expense.vehicle.name}
            </PageLink>
          ) : (
            "-"
          )}
        </InfoItem>
        <InfoItem label="نوع المصروف">{getLabel(VEHICLE_EXPENSE_TYPES, expense.type)}</InfoItem>
        <InfoItem label={expense.supplier ? "طريقة الدفع" : "اتدفع من"}>
          <PaidFrom expense={expense} />
        </InfoItem>
        {isFuel && <InfoItem label="اللترات">{expense.liters === null ? "-" : formatNumber(expense.liters)}</InfoItem>}
        <InfoItem label="قراية العداد (كم)">
          <Kilometres value={expense.odometer} />
        </InfoItem>
        {isMaintenance && (
          <>
            <InfoItem label="الصيانة الجاية عند (كم)">
              <Kilometres value={expense.nextServiceKm} />
            </InfoItem>
            <InfoItem label="الصيانة الجاية بتاريخ">{formatDay(expense.nextServiceDate)}</InfoItem>
          </>
        )}
        <InfoItem label="السواق">{expense.driver?.fullName ?? "بدون سواق"}</InfoItem>
        <InfoItem label="الفرع">{expense.branch?.name ?? "-"}</InfoItem>
        <InfoItem label="رقم الإيصال">{expense.reference || "-"}</InfoItem>
        <InfoItem label="القيد">
          {expense.journalEntry ? (
            <PageLink to={`/journal-entries/${expense.journalEntry.id}`} dir="ltr">
              {expense.journalEntry.code}
            </PageLink>
          ) : (
            <span className="text-slate-500">يُنشأ عند الترحيل</span>
          )}
        </InfoItem>
        <AuditInfo doc={expense} />
        <InfoItem label="ملاحظات" wide>
          <span className="whitespace-pre-line">{expense.notes || "-"}</span>
        </InfoItem>
      </InfoGrid>
    </SectionCard>
  );
}

export default VehicleExpenseInfo;
