// «تسجيل اليوم» tab: اليوم (today to start, never after today) + الفرع (a scoped user: his, locked) → the branch's
// employees with the day's saved records (GET /employees/branch/:id + GET /attendance?dateFrom=D&dateTo=D) →
// AttendanceSheet. Another day / branch while there are unsaved changes asks first; `dirty` / `onDirtyChange` live in
// the page (its unsaved-changes guard covers a link click from either tab).
import { useState } from "react";
import Alert from "../../../components/ui/Alert";
import PageLink from "../../../components/ui/PageLink";
import ConfirmDialog from "../../../components/ui/ConfirmDialog";
import DateInput from "../../../components/ui/DateInput";
import EmptyState from "../../../components/ui/EmptyState";
import ErrorState from "../../../components/ui/ErrorState";
import LoadingState from "../../../components/ui/LoadingState";
import Select from "../../../components/ui/Select";
import useAutoHideMessage from "../../../hooks/useAutoHideMessage";
import useLoadData from "../../../hooks/useLoadData";
import useSessionUser from "../../../hooks/useSessionUser";
import { NO_BRANCH_TEXT, isScopedWithoutBranch } from "../../../utils/branchScope";
import { todayDay } from "../../../utils/dates";
import { hasPermission, isBranchScoped } from "../../../utils/permissions";
import { getBranchEmployees, getDayAttendance } from "../attendanceApi";
import { FUTURE_DAY_ERROR, buildRows, lockedPayrollPath } from "../attendanceRows";
import AttendanceSheet from "./AttendanceSheet";

// The rows of one day in one branch. Without employees.view / users.manage only the saved records are shown.
async function loadDay(day, branchId, canListEmployees) {
  if (!day || !branchId || day > todayDay()) return null;
  const [employees, records] = await Promise.all([
    canListEmployees ? getBranchEmployees(branchId) : null,
    getDayAttendance(day, branchId),
  ]);
  return { day, branchId, rows: buildRows(employees, records, day) };
}

function startBranch(user, branches) {
  if (isBranchScoped(user)) return user.branchId ?? "";
  if (user.branchId && branches.some((branch) => branch.id === user.branchId)) return user.branchId;
  return branches.length === 1 ? branches[0].id : "";
}

function AttendanceDay({ branches, dirty, onDirtyChange: setDirty }) {
  const user = useSessionUser();
  const scoped = isBranchScoped(user);
  const canEdit = hasPermission(user, "attendance.manage");
  const canListEmployees = hasPermission(user, "employees.view") || hasPermission(user, "users.manage");

  const [filters, setFilters] = useState(() => ({ day: todayDay(), branchId: startBranch(user, branches) }));
  const [dayText, setDayText] = useState({ value: todayDay(), invalid: false }); // the DateInput's own value
  const [pending, setPending] = useState(null); // a filter change waiting for «تجاهل التغييرات»
  const [savedCount, setSavedCount] = useState(0);
  const [message, showMessage] = useAutoHideMessage();
  const [saveError, setSaveError] = useState(null); // { text, locked } of a save that was half done

  const { data, loading, error, reload, setData } = useLoadData(
    () => loadDay(filters.day, filters.branchId, canListEmployees),
    [filters.day, filters.branchId, canListEmployees],
  );
  const future = filters.day > todayDay();

  function applyFilters(changes) {
    setFilters({ ...filters, ...changes });
    setSaveError(null);
    setDirty(false);
  }

  // Asks first when the table has unsaved changes.
  function requestFilters(changes) {
    if (dirty) setPending(changes);
    else applyFilters(changes);
  }

  function changeDay(value, { invalid }) {
    setDayText({ value, invalid });
    if (value && !invalid) requestFilters({ day: value });
  }

  function handleSaved(result, fresh) {
    setDirty(false);
    setSavedCount((count) => count + 1);
    if (fresh) setData(fresh);
    else reload();
    if (result.error) {
      setSaveError({ text: result.error, locked: Boolean(result.locked) });
    } else {
      setSaveError(null);
      showMessage(result.message);
    }
  }

  function renderBody() {
    if (scoped && isScopedWithoutBranch(user)) return <Alert type="warning">{NO_BRANCH_TEXT}</Alert>;
    if (!filters.branchId) return <EmptyState message="اختار الفرع علشان يظهر موظفينه" />;
    if (future) return <Alert type="warning">{FUTURE_DAY_ERROR}</Alert>;
    if (loading) return <LoadingState message="جارٍ تحميل حضور اليوم..." />;
    if (error) return <ErrorState message={error} onRetry={reload} />;
    if (!data || data.rows.length === 0) {
      return <EmptyState message="مفيش موظفين في الفرع ده في اليوم ده" />;
    }
    return (
      <AttendanceSheet
        key={`${data.day}|${data.branchId}|${savedCount}`}
        day={data.day}
        branchId={data.branchId}
        rows={data.rows}
        canEdit={canEdit}
        reloadDay={() => loadDay(data.day, data.branchId, canListEmployees)}
        onSaved={handleSaved}
        onDirtyChange={setDirty}
      />
    );
  }

  return (
    <div>
      <div className="mb-4 rounded-card border border-surface-border bg-surface p-4 shadow-card">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <DateInput label="اليوم" required value={dayText.value} onChange={changeDay} />
          <Select
            label="الفرع"
            required
            value={filters.branchId}
            options={branches.map((branch) => ({ value: branch.id, label: branch.name }))}
            placeholder="اختار الفرع"
            onChange={(event) => requestFilters({ branchId: event.target.value })}
            readOnly={scoped}
            disabled={scoped}
          />
        </div>
        <p className="mt-3 text-sm text-slate-500">سجّل الاستثناءات بس: اللي مش متسجل يعتبر حاضر</p>
        {!canListEmployees && (
          <p className="mt-1 text-sm text-amber-700">
            مش مسموح لك تشوف قائمة الموظفين: ظاهر بس اللي اتسجل لهم استثناء
          </p>
        )}
      </div>

      {message && (
        <Alert type="success" className="mb-4">
          {message}
        </Alert>
      )}
      {saveError && (
        <Alert type="error" className="mb-4">
          {saveError.text}
          {saveError.locked && (
            <PageLink
              to={lockedPayrollPath(filters.branchId, filters.day)}
              fallback={null}
              className="ms-2 font-semibold underline"
            >
              افتح المسير
            </PageLink>
          )}
        </Alert>
      )}
      {renderBody()}

      <ConfirmDialog
        open={Boolean(pending)}
        title="تجاهل التغييرات"
        message="فيه تغييرات في حضور اليوم لسه ماتحفظتش. تسيبها وتفتح يوم أو فرع تاني؟"
        confirmLabel="تجاهل التغييرات"
        cancelLabel="البقاء في الصفحة"
        onConfirm={() => {
          applyFilters(pending);
          setPending(null);
        }}
        onCancel={() => {
          setDayText({ value: filters.day, invalid: false });
          setPending(null);
        }}
      />
    </div>
  );
}

export default AttendanceDay;
