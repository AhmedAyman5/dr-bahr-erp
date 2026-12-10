// النسخ الاحتياطي (/backups, backup.manage). Docs: ../backend/doc/week6/system.txt, FRONTEND_WEEK6_READ_FIRST PART 7,
// week6flow 11.10.
// ONE loader (the state + the list, in parallel). "نسخة احتياطية دلوقتي" = POST /system/backups with no body (NO
// confirm: it changes no data; loading + disabled while it runs); whatever the outcome → a silent refresh() so the
// state and the list follow. Restore is not here: the technician runs a script.
import { useState } from "react";
import { DatabaseBackup } from "lucide-react";
import PageHeader from "../../components/layout/PageHeader";
import SectionCard from "../../components/documents/SectionCard";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import useAutoHideMessage from "../../hooks/useAutoHideMessage";
import useLoadData from "../../hooks/useLoadData";
import BackupStatusCard from "./components/BackupStatusCard";
import BackupsTable from "./components/BackupsTable";
import { getBackupErrorMessage } from "./backupTexts";
import { createBackup, getBackups, getSystemStatus } from "./backupsApi";

const SUBTITLE = "البرنامج بياخد نسخة من بيانات البرنامج لوحده كل يوم، ويحتفظ بآخر 30 يوم + أول نسخة من كل شهر لمدة سنة";
const WARNING_TEXT = "آخر نسخة احتياطية قديمة (أكتر من يومين) أو فشلت: اعمل نسخة دلوقتي وراجع الفولدر";
const COPY_FAILED_TEXT = "بس النسخة التانية فشلت، راجع فولدر النسخة التانية";

async function loadBackupsPage() {
  const [status, backups] = await Promise.all([getSystemStatus(), getBackups()]);
  return { status, backups };
}

function Backups() {
  const { data, loading, error, refreshError, reload, refresh } = useLoadData(loadBackupsPage, []);
  const [running, setRunning] = useState(false);
  const [success, showSuccess, hideSuccess] = useAutoHideMessage();
  const [copyFailed, setCopyFailed] = useState(false);
  const [actionError, setActionError] = useState("");

  async function backupNow() {
    setRunning(true);
    hideSuccess();
    setCopyFailed(false);
    setActionError("");
    try {
      const result = await createBackup();
      showSuccess(`اتعملت نسخة احتياطية: ${result.fileName}`);
      setCopyFailed(result.copyOk === false);
    } catch (err) {
      setActionError(getBackupErrorMessage(err));
    } finally {
      setRunning(false);
      refresh();
    }
  }

  function renderContent() {
    if (loading) return <LoadingState message="جارٍ تحميل حالة النسخ الاحتياطي..." />;
    if (error) return <ErrorState message={error} onRetry={reload} />;
    const { status, backups } = data;
    return (
      <>
        {status.backupWarning && (
          <Alert type="error" className="mb-4">
            {WARNING_TEXT}
          </Alert>
        )}
        <BackupStatusCard status={status} />
        <SectionCard title="النسخ المحفوظة">
          <BackupsTable backups={backups} hasCopyDir={Boolean(status.backupCopyDir)} />
        </SectionCard>
        <p className="text-sm text-slate-500">
          استرجاع نسخة مش من هنا: بيعمله الفني بالسكريبت (بيستبدل بيانات البرنامج كلها)
        </p>
      </>
    );
  }

  return (
    <div>
      <PageHeader
        title="النسخ الاحتياطي"
        subtitle={SUBTITLE}
        action={
          <Button onClick={backupNow} loading={running} disabled={running}>
            {!running && <DatabaseBackup size={18} />}
            نسخة احتياطية دلوقتي
          </Button>
        }
      />
      {success && (
        <Alert type="success" className="mb-4" onClose={hideSuccess}>
          {success}
        </Alert>
      )}
      {copyFailed && (
        <Alert type="warning" className="mb-4" onClose={() => setCopyFailed(false)}>
          {COPY_FAILED_TEXT}
        </Alert>
      )}
      {actionError && (
        <Alert type="error" className="mb-4" onClose={() => setActionError("")}>
          {actionError}
        </Alert>
      )}
      {refreshError && (
        <Alert type="error" className="mb-4">
          {refreshError}
        </Alert>
      )}
      {renderContent()}
    </div>
  );
}

export default Backups;
