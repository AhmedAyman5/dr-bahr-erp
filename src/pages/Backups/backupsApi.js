// All backend calls of the backup screen (/backups, backup.manage). Docs: ../backend/doc/week6/system.txt sections 4)
// + 5), FRONTEND_WEEK6_READ_FIRST PART 7, week6flow 11.10. Not branch-scoped. Restore is NOT an endpoint (a script).
import api from "../../services/api";

// → { version, database: "ok" | "down", lastBackupAt (ISO) | null, lastBackupFile | null, lastBackupSize (bytes, a
//     NUMBER) | null, backupCopyOk: true | false (failed) | null (no second folder), backupDir, backupCopyDir | null,
//     lastError | null (technical text), backupWarning }
export async function getSystemStatus() {
  const response = await api.get("/system/status");
  return response.data.data;
}

// → [{ fileName, size (bytes, a number), createdAt (ISO), inCopyDir }] newest first, a plain array (no pagination).
export async function getBackups() {
  const response = await api.get("/system/backups");
  return response.data.data;
}

// POST with NO body → { fileName, size, copyOk: true | false | null }. Takes as long as pg_dump (seconds).
// 409 INVALID_STATUS = another backup is running · 500 BACKUP_FAILED = it failed (the reason: status.lastError).
export async function createBackup() {
  const response = await api.post("/system/backups");
  return response.data.data;
}
