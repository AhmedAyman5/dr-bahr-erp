// «ملخص الشهر» tab (PART 3 D, payroll.txt C): الشهر (last month to start, never after this month) + الفرع (a scoped
// user: his, locked; else «كل الفروع» = every branch) → GET /attendance/summary: one row per active employee (also
// the ones with nothing recorded): غياب · إجازة مدفوعة · إجازة من غير مرتب (days) · تأخير · إضافي (minutes) ·
// مكافآت · جزاءات (the amounts and the days apart, AS ENTERED: no money is computed from the days). Read only: the
// month is checked here before the payroll is made. A 0 = an empty cell.
import { useState } from "react";
import Alert from "../../../components/ui/Alert";
import DataTable from "../../../components/ui/DataTable";
import EmptyState from "../../../components/ui/EmptyState";
import ErrorState from "../../../components/ui/ErrorState";
import LoadingState from "../../../components/ui/LoadingState";
import MonthInput from "../../../components/ui/MonthInput";
import Select from "../../../components/ui/Select";
import StackedCell from "../../../components/ui/StackedCell";
import useLoadData from "../../../hooks/useLoadData";
import useSessionUser from "../../../hooks/useSessionUser";
import { NO_BRANCH_TEXT, isScopedWithoutBranch } from "../../../utils/branchScope";
import { addMonths, currentMonth } from "../../../utils/dates";
import { formatMoney, formatNumber } from "../../../utils/format";
import { isBranchScoped } from "../../../utils/permissions";
import { getAttendanceSummary } from "../attendanceApi";

// "2 يوم" / "90 دقيقة"; 0 → nothing.
function countText(value, unit) {
  return Number(value) > 0 ? `${formatNumber(value)} ${unit}` : "";
}

// An adjustment total as entered: the amount over the days (each only when > 0).
function AdjustmentCell({ total }) {
  const amount = Number(total?.amount) > 0 ? <span dir="ltr">{formatMoney(total.amount)}</span> : null;
  const days = countText(total?.days, "يوم");
  if (!amount && !days) return null;
  return amount ? <StackedCell main={amount} sub={days} /> : days;
}

function getColumns(branchNames) {
  return [
    {
      key: "employee",
      label: "الموظف",
      render: (row) => {
        const branch = branchNames ? branchNames.get(row.employee?.branchId) : null;
        return (
          <StackedCell
            main={row.employee?.fullName ?? "-"}
            sub={
              <>
                <bdi>{row.employee?.code}</bdi>
                {branch && ` · ${branch}`}
              </>
            }
          />
        );
      },
    },
    { key: "absentDays", label: "غياب", render: (row) => countText(row.absentDays, "يوم") },
    { key: "paidLeaveDays", label: "إجازة مدفوعة", render: (row) => countText(row.paidLeaveDays, "يوم") },
    { key: "unpaidLeaveDays", label: "إجازة من غير مرتب", render: (row) => countText(row.unpaidLeaveDays, "يوم") },
    { key: "lateMinutes", label: "تأخير", render: (row) => countText(row.lateMinutes, "دقيقة") },
    { key: "overtimeMinutes", label: "إضافي", render: (row) => countText(row.overtimeMinutes, "دقيقة") },
    { key: "bonuses", label: "مكافآت", render: (row) => <AdjustmentCell total={row.bonuses} /> },
    { key: "penalties", label: "جزاءات", render: (row) => <AdjustmentCell total={row.penalties} /> },
  ];
}

function AttendanceSummary({ branches }) {
  const user = useSessionUser();
  const scoped = isBranchScoped(user);
  const noBranch = scoped && isScopedWithoutBranch(user);
  const [month, setMonth] = useState(() => addMonths(currentMonth(), -1));
  const [branchId, setBranchId] = useState(scoped ? (user.branchId ?? "") : "");

  const { data, loading, error, reload } = useLoadData(
    () => (month && !noBranch ? getAttendanceSummary(month, branchId) : null),
    [month, branchId, noBranch],
  );
  // «كل الفروع»: each row says its branch.
  const branchNames = branchId ? null : new Map(branches.map((branch) => [branch.id, branch.name]));

  function renderBody() {
    if (noBranch) return <Alert type="warning">{NO_BRANCH_TEXT}</Alert>;
    if (!month) return <EmptyState message="اختار الشهر علشان يظهر ملخصه" />;
    if (loading) return <LoadingState message="جارٍ تحميل ملخص الشهر..." />;
    if (error) return <ErrorState message={error} onRetry={reload} />;
    if (!data || data.employees.length === 0) return <EmptyState message="مفيش موظفين في الفرع ده" />;
    return (
      <DataTable
        columns={getColumns(branchNames)}
        rows={data.employees.map((row) => ({ ...row, id: row.employee?.id }))}
        dense
      />
    );
  }

  return (
    <div>
      <div className="mb-4 rounded-card border border-surface-border bg-surface p-4 shadow-card">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <MonthInput label="الشهر" required max={currentMonth()} value={month} onChange={setMonth} />
          <Select
            label="الفرع"
            value={branchId}
            options={branches.map((branch) => ({ value: branch.id, label: branch.name }))}
            placeholder="كل الفروع"
            onChange={(event) => setBranchId(event.target.value)}
            readOnly={scoped}
            disabled={scoped}
          />
        </div>
        <p className="mt-3 text-sm text-slate-500">راجع الشهر هنا قبل ما تعمل المسير</p>
      </div>
      {renderBody()}
    </div>
  );
}

export default AttendanceSummary;
