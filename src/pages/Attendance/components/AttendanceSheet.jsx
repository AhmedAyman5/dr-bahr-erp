// The day's table: one row per employee of the branch (created once the day loaded: the parent keys it by day +
// branch + save, so a saved day starts fresh). Each row: الحالة · دقايق التأخير · دقايق الإضافي (حاضر only) · ملاحظات.
// «حفظ» (attendance.manage) = ONE POST /attendance with the CHANGED rows that are not a plain حاضر (the whole row:
// a record replaces the saved one), THEN a DELETE for each saved record turned back to a plain حاضر. The deletes run
// only after the POST succeeded; one that fails is told by name (what was saved stays saved).
// Usage: <AttendanceSheet key={…} day branchId rows canEdit reloadDay onSaved({ message | error, locked }, freshDay)
//          onDirtyChange />
// The month lock (the branch's payroll of that month is POSTED) → the message + «افتح المسير» (that payroll).
// onDirtyChange(true / false): the parents ask before another day / branch / page drops the typed changes (the
// unsaved-changes guard lives in Attendance.jsx: this table may sit in a hidden tab).
import { useState } from "react";
import Alert from "../../../components/ui/Alert";
import PageLink from "../../../components/ui/PageLink";
import DataTable from "../../../components/ui/DataTable";
import Input from "../../../components/ui/Input";
import Select from "../../../components/ui/Select";
import StackedCell from "../../../components/ui/StackedCell";
import FormSaveBar from "../../../components/documents/FormSaveBar";
import { getErrorMessage } from "../../../utils/errors";
import { formatCount } from "../../../utils/format";
import { ATTENDANCE_STATUSES } from "../../../utils/labels";
import { deleteAttendance, saveAttendance } from "../attendanceApi";
import {
  MAX_NOTES,
  MAX_RECORDS,
  MONTH_LOCKED,
  changeRow,
  getSaveError,
  isMonthLocked,
  isPlainRow,
  isRowChanged,
  lockedPayrollPath,
  toRecord,
  validateRows,
} from "../attendanceRows";

function AttendanceSheet({ day, branchId, rows: savedRows, canEdit, reloadDay, onSaved, onDirtyChange }) {
  const [rows, setRows] = useState(savedRows);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState("");
  const [locked, setLocked] = useState(false); // the error is the month lock
  const [saving, setSaving] = useState(false);

  const savedById = new Map(savedRows.map((row) => [row.employeeId, row]));
  const changedRows = rows.filter((row) => isRowChanged(row, savedById.get(row.employeeId)));
  const recordedCount = savedRows.filter((row) => row.recordId).length;

  function change(employeeId, changes) {
    const next = rows.map((row) => (row.employeeId === employeeId ? changeRow(row, changes) : row));
    setRows(next);
    onDirtyChange(next.some((row) => isRowChanged(row, savedById.get(row.employeeId))));
    if (errors[employeeId]) setErrors({ ...errors, [employeeId]: undefined });
  }

  function discard() {
    setRows(savedRows);
    setErrors({});
    setError("");
    onDirtyChange(false);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setLocked(false);
    const found = validateRows(changedRows);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      setError("راجع الأرقام اللي باللون الأحمر");
      return;
    }
    const toSave = changedRows.filter((row) => !isPlainRow(row));
    const toDelete = changedRows.filter((row) => isPlainRow(row) && row.recordId);
    if (toSave.length > MAX_RECORDS) {
      setError(`ماينفعش تحفظ أكتر من ${MAX_RECORDS} موظف مرة واحدة`);
      return;
    }

    setSaving(true);
    try {
      if (toSave.length > 0) await saveAttendance(day, toSave.map(toRecord));
    } catch (err) {
      const found = getSaveError(err, toSave);
      if (found.employeeId) setErrors({ [found.employeeId]: { [found.field ?? "status"]: found.message } });
      setError(found.message);
      setLocked(Boolean(found.locked));
      setSaving(false);
      return;
    }

    // The deletes, one by one (each is a separate request): the names of the ones that failed.
    const failed = [];
    let lastError = "";
    let lockedMonth = false;
    for (const row of toDelete) {
      try {
        await deleteAttendance(row.recordId);
      } catch (err) {
        failed.push(row.fullName);
        lockedMonth = isMonthLocked(err, "date");
        lastError = lockedMonth ? MONTH_LOCKED : getErrorMessage(err);
      }
    }
    // The day again (the new records' ids); null when that fails: the parent loads it itself.
    const fresh = await reloadDay().catch(() => null);
    const saved = formatCount(toSave.length + toDelete.length - failed.length, "موظف", "موظفين");
    if (failed.length > 0) {
      onSaved({ error: `اتحفظ ${saved}، بس ماتمسحش تسجيل: ${failed.join("، ")} (${lastError})`, locked: lockedMonth }, fresh);
    } else {
      onSaved({ message: `تم حفظ حضور ${saved}` }, fresh);
    }
  }

  const columns = [
    {
      key: "employee",
      label: "الموظف",
      render: (row) => (
        <StackedCell main={row.missing ? `${row.fullName} (محذوف)` : row.fullName} sub={<bdi>{row.code}</bdi>} />
      ),
    },
    {
      key: "status",
      label: "الحالة",
      render: (row) => (
        <Select
          aria-label={`حالة ${row.fullName}`}
          value={row.status}
          options={ATTENDANCE_STATUSES}
          onChange={(event) => change(row.employeeId, { status: event.target.value })}
          readOnly={!canEdit || row.missing}
          disabled={!canEdit || row.missing || saving}
          error={errors[row.employeeId]?.status}
          className="min-w-36"
        />
      ),
    },
    minutesColumn("late", "دقايق التأخير"),
    minutesColumn("overtime", "دقايق الإضافي"),
    {
      key: "notes",
      label: "ملاحظات",
      render: (row) => (
        <Input
          aria-label={`ملاحظات ${row.fullName}`}
          value={row.notes}
          maxLength={MAX_NOTES}
          onChange={(event) => change(row.employeeId, { notes: event.target.value })}
          readOnly={!canEdit || row.missing}
          disabled={saving}
          error={errors[row.employeeId]?.notes}
          className="min-w-40"
        />
      ),
    },
  ];

  function minutesColumn(field, label) {
    return {
      key: field,
      label,
      render: (row) => (
        <Input
          aria-label={`${label} — ${row.fullName}`}
          dir="ltr"
          inputMode="numeric"
          value={row.status === "PRESENT" ? row[field] : ""}
          onChange={(event) => change(row.employeeId, { [field]: event.target.value })}
          readOnly={!canEdit || row.missing || row.status !== "PRESENT"}
          disabled={saving || row.status !== "PRESENT"}
          title={row.status !== "PRESENT" ? "التأخير والإضافي للحاضر بس" : undefined}
          error={errors[row.employeeId]?.[field]}
          className="w-24"
        />
      ),
    };
  }

  function rowClassName(row) {
    if (errors[row.employeeId]) return "bg-red-50 align-top";
    if (isRowChanged(row, savedById.get(row.employeeId))) return "bg-amber-50 align-top";
    return "align-top";
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <p className="mb-3 text-sm text-slate-600">
        {formatCount(rows.length, "موظف", "موظفين")} · {formatCount(recordedCount, "استثناء متسجل", "استثناءات متسجلة")}
        {changedRows.length > 0 && (
          <span className="text-amber-700"> · {formatCount(changedRows.length, "تغيير لسه ماتحفظش", "تغييرات لسه ماتحفظتش")}</span>
        )}
      </p>
      {error && (
        <Alert type="error" className="mb-4">
          {error}
          {locked && (
            <PageLink to={lockedPayrollPath(branchId, day)} fallback={null} className="ms-2 font-semibold underline">
              افتح المسير
            </PageLink>
          )}
        </Alert>
      )}
      <DataTable columns={columns} rows={rows} rowKey="employeeId" dense rowClassName={rowClassName} />
      {canEdit && (
        <FormSaveBar
          saving={saving}
          onCancel={discard}
          blockedTitle={changedRows.length === 0 ? "مفيش تغيير يتحفظ" : undefined}
        />
      )}
    </form>
  );
}

export default AttendanceSheet;
