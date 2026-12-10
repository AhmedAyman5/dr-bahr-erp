// «بيانات اليومية» of a vehicle day: number, date, vehicle (→ its page), driver (→ his statement), branch, «العداد»
// (start → end = km), and once closed «التسوية»: المتوقع · سلّم · العجز (a minus = زيادة) · «المطلوب من السواق»
// (summary.driverCharge) · الخزنة اللي استلمت · قيد التسوية; then who did what and ملاحظات. Every number is the server's.
import AuditInfo from "../../../components/documents/AuditInfo";
import { InfoGrid, InfoItem } from "../../../components/documents/InfoGrid";
import SectionCard from "../../../components/documents/SectionCard";
import PageLink from "../../../components/ui/PageLink";
import { formatDay, formatMoney, formatNumber } from "../../../utils/format";
import { toCents } from "../dayForm";

function Km({ value }) {
  if (value === null || value === undefined) return <span className="text-slate-400">—</span>;
  return (
    <span className="whitespace-nowrap">
      <bdi>{formatNumber(value)}</bdi> كم
    </span>
  );
}

function Shortage({ value }) {
  const cents = toCents(value);
  if (cents === 0) return <span dir="ltr">{formatMoney(value)}</span>;
  return (
    <span className={cents > 0 ? "font-semibold text-red-700" : "font-semibold text-amber-700"}>
      <span dir="ltr">{formatMoney(Math.abs(cents) / 100)}</span> {cents > 0 ? "عجز" : "زيادة"}
    </span>
  );
}

function Settlement({ day }) {
  const charge = day.summary?.driverCharge ?? "0.00";
  return (
    <SectionCard title="التسوية">
      <InfoGrid>
        <InfoItem label="المتوقع (المفروض معاه)">
          <span dir="ltr">{formatMoney(day.expectedAmount)}</span>
        </InfoItem>
        <InfoItem label="سلّم">
          <span dir="ltr">{formatMoney(day.handedAmount)}</span>
        </InfoItem>
        <InfoItem label="العجز">
          <Shortage value={day.cashShortage} />
        </InfoItem>
        <InfoItem label="عجز بضاعة على السواق">
          <span dir="ltr">{formatMoney(day.goodsShortageAmount)}</span>
        </InfoItem>
        <InfoItem label="المطلوب من السواق">
          <span dir="ltr" className={`text-lg font-bold ${toCents(charge) > 0 ? "text-red-700" : "text-slate-900"}`}>
            {formatMoney(charge)}
          </span>
        </InfoItem>
        <InfoItem label="الخزنة اللي استلمت">
          {day.cashAccount ? `${day.cashAccount.code} — ${day.cashAccount.name}` : "خزنة الفرع"}
        </InfoItem>
        <InfoItem label="قيد التسوية">
          {day.journalEntry ? (
            <PageLink to={`/journal-entries/${day.journalEntry.id}`} dir="ltr">
              {day.journalEntry.code}
            </PageLink>
          ) : (
            <span className="text-slate-500">مفيش قيد: كل المبالغ صفر</span>
          )}
        </InfoItem>
      </InfoGrid>
    </SectionCard>
  );
}

function DayInfo({ day }) {
  const km = day.summary?.km ?? null;
  return (
    <>
      {day.status !== "DRAFT" && <Settlement day={day} />}
      <SectionCard title="بيانات اليومية">
        <InfoGrid>
          <InfoItem label="رقم اليومية">
            <span dir="ltr">{day.code}</span>
          </InfoItem>
          <InfoItem label="تاريخ اليومية">{formatDay(day.dayDate)}</InfoItem>
          <InfoItem label="العربية">
            {day.vehicle ? (
              <PageLink to={`/vehicles/${day.vehicleId}`}>
                {day.vehicle.plateNumber} — {day.vehicle.name}
              </PageLink>
            ) : (
              "-"
            )}
          </InfoItem>
          <InfoItem label="السواق">
            {day.driver ? (
              <PageLink to={`/employees/${day.driverId}/statement`} title="كشف حساب">
                {day.driver.fullName}
              </PageLink>
            ) : (
              "-"
            )}
          </InfoItem>
          <InfoItem label="الفرع">{day.branch?.name ?? "-"}</InfoItem>
          <InfoItem label="العداد">
            <Km value={day.odometerStart} /> ← <Km value={day.odometerEnd} />
            <span className="mt-0.5 block text-xs text-slate-500">
              {km === null ? "الكيلومترات بتظهر لما العدادين يتكتبوا" : `الكيلومترات: ${formatNumber(km)} كم`}
            </span>
          </InfoItem>
          <AuditInfo doc={day} feminine />
          <InfoItem label="ملاحظات" wide>
            <span className="whitespace-pre-line">{day.notes || "-"}</span>
          </InfoItem>
        </InfoGrid>
      </SectionCard>
    </>
  );
}

export default DayInfo;
