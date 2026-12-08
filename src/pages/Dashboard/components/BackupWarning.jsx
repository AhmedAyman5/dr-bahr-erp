// The red "old / failed backup" bar at the very top of the Dashboard (FRONTEND_WEEK6_READ_FIRST PART 7.3).
// RENDERED ONLY for a user with backup.manage (the Dashboard checks it: nobody else ever calls GET /system/status).
// Its own load, once per Dashboard load; a failure (or no warning) → nothing at all (no error state: it is a hint).
import Alert from "../../../components/ui/Alert";
import PageLink from "../../../components/ui/PageLink";
import useLoadData from "../../../hooks/useLoadData";
import { getSystemStatus } from "../dashboardApi";

function BackupWarning() {
  const status = useLoadData(getSystemStatus, []);
  if (!status.data?.backupWarning) return null;

  return (
    <Alert type="error" className="mb-4">
      ⚠ آخر نسخة احتياطية قديمة أو فشلت.{" "}
      <PageLink to="/backups" className="font-semibold underline hover:text-red-800">
        افتح شاشة النسخ الاحتياطي
      </PageLink>
    </Alert>
  );
}

export default BackupWarning;
