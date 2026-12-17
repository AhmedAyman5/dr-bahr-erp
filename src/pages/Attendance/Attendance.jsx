// الحضور والانصراف (/attendance, attendance.view; Week 11, hr.txt B, FRONTEND_WEEK11_READ_FIRST PART 1 B). Only the
// EXCEPTIONS are saved (غياب، إجازة، تأخير، إضافي): an employee with no record on a day = a normal present day.
// Three tabs (?tab=day|log|summary, replace): «تسجيل اليوم» (AttendanceDay: one day of one branch, saved by
// attendance.manage), «السجل» (AttendanceLog: every saved record, paginated) and «ملخص الشهر» (AttendanceSummary: a
// month per employee, checked before the payroll). The day tab stays MOUNTED (hidden) while another tab is shown, so
// switching tabs never drops typed changes; the unsaved-changes guard lives here (not in the hidden tab).
// ONE lists loader: the branches + every employee (employees.view
// or users.manage; a scoped user's branch only) for the log's الموظف filter.
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import PageHeader from "../../components/layout/PageHeader";
import ReportTabs from "../../components/reports/ReportTabs";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import UnsavedChangesDialog from "../../components/ui/UnsavedChangesDialog";
import useLoadData from "../../hooks/useLoadData";
import useUnsavedChanges from "../../hooks/useUnsavedChanges";
import useSessionUser from "../../hooks/useSessionUser";
import { hasPermission, isBranchScoped } from "../../utils/permissions";
import { getBranches, getEmployees } from "./attendanceApi";
import AttendanceDay from "./components/AttendanceDay";
import AttendanceLog from "./components/AttendanceLog";
import AttendanceSummary from "./components/AttendanceSummary";

const TABS = [
  { id: "day", label: "تسجيل اليوم" },
  { id: "log", label: "السجل" },
  { id: "summary", label: "ملخص الشهر" },
];

// branches + employees (null = the user can't list them: the log has no الموظف filter).
async function loadLists(canListEmployees, scopedBranchId) {
  const [branches, employees] = await Promise.all([getBranches(), canListEmployees ? getEmployees() : null]);
  const scoped = employees && scopedBranchId !== null;
  return { branches, employees: scoped ? employees.filter((item) => item.branchId === scopedBranchId) : employees };
}

function Attendance() {
  const user = useSessionUser();
  const canListEmployees = hasPermission(user, "employees.view") || hasPermission(user, "users.manage");
  const scopedBranchId = isBranchScoped(user) ? (user.branchId ?? "") : null;
  const { data, loading, error, reload } = useLoadData(
    () => loadLists(canListEmployees, scopedBranchId),
    [canListEmployees, scopedBranchId],
  );

  // The day's table has unsaved changes (reported by AttendanceDay).
  const [dayDirty, setDayDirty] = useState(false);
  const guard = useUnsavedChanges(dayDirty);

  const [searchParams, setSearchParams] = useSearchParams();
  const tab = TABS.find((item) => item.id === searchParams.get("tab")) ?? TABS[0];

  function renderContent() {
    if (loading) return <LoadingState />;
    if (error) return <ErrorState message={error} onRetry={reload} />;
    return (
      <>
        <ReportTabs
          tabs={TABS}
          activeId={tab.id}
          onChange={(id) => setSearchParams({ tab: id }, { replace: true })}
          label="الحضور"
        />
        <div hidden={tab.id !== "day"}>
          <AttendanceDay branches={data.branches} dirty={dayDirty} onDirtyChange={setDayDirty} />
        </div>
        {tab.id === "log" && <AttendanceLog branches={data.branches} employees={data.employees} />}
        {tab.id === "summary" && <AttendanceSummary branches={data.branches} />}
      </>
    );
  }

  return (
    <div>
      <PageHeader title="الحضور والانصراف" subtitle="الغياب والإجازات والتأخير والإضافي لكل موظف، يوم بيوم" />
      {renderContent()}
      <UnsavedChangesDialog guard={guard} />
    </div>
  );
}

export default Attendance;
