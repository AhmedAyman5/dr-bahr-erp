// "حالة النسخ الاحتياطي": GET /system/status in an InfoGrid. Paths, file names and the version are ltr; lastError is
// the technical text AS IS (for the technician, never translated) in a red box.
import { InfoGrid, InfoItem } from "../../../components/documents/InfoGrid";
import SectionCard from "../../../components/documents/SectionCard";
import { formatDateTime, formatFileSize } from "../../../utils/format";
import { timeAgoText } from "../backupTexts";

function Ltr({ children }) {
  return (
    <span dir="ltr" className="break-all">
      {children ?? "-"}
    </span>
  );
}

function CopyState({ status }) {
  if (status.backupCopyOk === true) {
    return (
      <>
        <span className="font-semibold text-green-700">اتعملت</span>
        <span className="mt-0.5 block text-xs text-slate-500">
          <Ltr>{status.backupCopyDir}</Ltr>
        </span>
      </>
    );
  }
  if (status.backupCopyOk === false) return <span className="font-semibold text-red-700">فشلت</span>;
  return (
    <>
      <span className="font-semibold text-slate-500">مش متظبطة</span>
      <span className="mt-0.5 block text-xs text-slate-500">ممكن تتظبط وقت التسطيب على OneDrive أو فلاشة</span>
    </>
  );
}

function BackupStatusCard({ status }) {
  return (
    <SectionCard title="حالة النسخ الاحتياطي">
      <InfoGrid>
        <InfoItem label="بيانات البرنامج">
          {status.database === "ok" ? (
            <span className="font-semibold text-green-700">شغالة</span>
          ) : (
            <span className="font-semibold text-red-700">واقفة</span>
          )}
        </InfoItem>
        <InfoItem label="آخر نسخة احتياطية">
          {status.lastBackupAt ? (
            `${formatDateTime(status.lastBackupAt)} — منذ ${timeAgoText(status.lastBackupAt)}`
          ) : (
            <span className="font-semibold text-red-700">مفيش نسخ لسه</span>
          )}
        </InfoItem>
        <InfoItem label="الملف">
          <Ltr>{status.lastBackupFile}</Ltr>
        </InfoItem>
        <InfoItem label="الحجم">
          <span dir="ltr">{formatFileSize(status.lastBackupSize)}</span>
        </InfoItem>
        <InfoItem label="النسخة التانية">
          <CopyState status={status} />
        </InfoItem>
        <InfoItem label="فولدر النسخ">
          <Ltr>{status.backupDir}</Ltr>
        </InfoItem>
        <InfoItem label="إصدار البرنامج">
          <Ltr>{status.version}</Ltr>
        </InfoItem>
      </InfoGrid>

      {status.lastError && (
        <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-red-700">
          <p className="text-sm font-semibold">آخر خطأ:</p>
          <p dir="ltr" className="mt-1 text-start text-xs break-all whitespace-pre-wrap">
            {status.lastError}
          </p>
        </div>
      )}
    </SectionCard>
  );
}

export default BackupStatusCard;
