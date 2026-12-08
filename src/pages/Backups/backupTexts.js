// Plain helpers of the backup screen (no React, no API): the "منذ …" text and the button's error texts.
import { getErrorMessage } from "../../utils/errors";

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

// How long ago an ISO time was: "أقل من ساعة" · "5 ساعة" · "3 يوم" (whole hours / days, rounded down).
// now = Date.now() by default (a parameter so the text is easy to check).
export function timeAgoText(iso, now = Date.now()) {
  const passed = now - Date.parse(iso);
  if (!Number.isFinite(passed) || passed < HOUR) return "أقل من ساعة";
  if (passed < DAY) return `${Math.floor(passed / HOUR)} ساعة`;
  return `${Math.floor(passed / DAY)} يوم`;
}

// 409 INVALID_STATUS means "a backup is already running" HERE ONLY (on documents it means a wrong status), so the
// text lives in this page. BACKUP_FAILED (500) and the rest → getErrorMessage (utils/errorTexts.js).
export const BACKUP_RUNNING_TEXT = "فيه نسخة احتياطية شغالة دلوقتي، استنى لما تخلص";

export function getBackupErrorMessage(error) {
  if (error?.response?.data?.code === "INVALID_STATUS") return BACKUP_RUNNING_TEXT;
  return getErrorMessage(error);
}
