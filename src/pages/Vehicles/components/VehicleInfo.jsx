// «بيانات العربية» of a vehicle's details: every field of GET /vehicles/:id (labels: FRONTEND_WEEK7_READ_FIRST
// PART 1) + the driver's licence + who added / changed it.
import AuditInfo from "../../../components/documents/AuditInfo";
import { InfoGrid, InfoItem } from "../../../components/documents/InfoGrid";
import SectionCard from "../../../components/documents/SectionCard";
import { formatDay, formatMoney, formatNumber } from "../../../utils/format";
import VehicleStatusBadge from "./VehicleStatusBadge";

// "50,000 كم" (the number kept in its own direction).
function Kilometres({ value }) {
  if (value === null || value === undefined) return "-";
  return (
    <span className="whitespace-nowrap">
      <bdi>{formatNumber(value)}</bdi> كم
    </span>
  );
}

function DriverText({ driver }) {
  if (!driver) return <span className="text-slate-500">بدون سواق</span>;
  return (
    <>
      {driver.fullName}{" "}
      <span dir="ltr" className="text-xs text-slate-500">
        {driver.code}
      </span>
    </>
  );
}

function VehicleInfo({ vehicle }) {
  const driver = vehicle.driver;
  return (
    <SectionCard title="بيانات العربية">
      <InfoGrid>
        <InfoItem label="رقم اللوحة">
          <span className="text-lg font-bold">{vehicle.plateNumber}</span>
        </InfoItem>
        <InfoItem label="الاسم / النوع">{vehicle.name}</InfoItem>
        <InfoItem label="كود العربية">
          <span dir="ltr">{vehicle.code}</span>
        </InfoItem>
        <InfoItem label="الفرع">{vehicle.branch?.name ?? "-"}</InfoItem>
        <InfoItem label="السواق">
          <DriverText driver={driver} />
        </InfoItem>
        <InfoItem label="الحالة">
          <VehicleStatusBadge status={vehicle.status} />
        </InfoItem>
        {driver && (
          <>
            <InfoItem label="رقم رخصة القيادة">
              {driver.drivingLicenseNumber ? <span dir="ltr">{driver.drivingLicenseNumber}</span> : "-"}
            </InfoItem>
            <InfoItem label="تاريخ انتهاء الرخصة">{formatDay(driver.drivingLicenseExpiry)}</InfoItem>
          </>
        )}
        <InfoItem label="العداد الحالي (كم)">
          <Kilometres value={vehicle.currentOdometer} />
        </InfoItem>
        <InfoItem label="الماركة">{vehicle.brand || "-"}</InfoItem>
        <InfoItem label="الموديل">{vehicle.model || "-"}</InfoItem>
        <InfoItem label="سنة الصنع">{vehicle.year ?? "-"}</InfoItem>
        <InfoItem label="الحمولة (كجم)">{vehicle.capacityKg === null ? "-" : formatNumber(vehicle.capacityKg)}</InfoItem>
        <InfoItem label="تاريخ الشراء">{formatDay(vehicle.purchaseDate)}</InfoItem>
        <InfoItem label="سعر الشراء">
          {vehicle.purchasePrice === null ? "-" : <span dir="ltr">{formatMoney(vehicle.purchasePrice)}</span>}
        </InfoItem>
        <AuditInfo doc={vehicle} feminine />
        <InfoItem label="ملاحظات" wide>
          <span className="whitespace-pre-line">{vehicle.notes || "-"}</span>
        </InfoItem>
      </InfoGrid>
    </SectionCard>
  );
}

export default VehicleInfo;
