// «السجل» tab: every saved record (GET /attendance, paginated, the OLDEST day first): filters الموظف · الفرع
// (unscoped) · الحالة · من / إلى (plain days: date is a date-only column). Read only (edit a day in «تسجيل اليوم»).
import ClearFiltersButton from "../../../components/ui/ClearFiltersButton";
import DataTable from "../../../components/ui/DataTable";
import DateRangeInputs from "../../../components/ui/DateRangeInputs";
import EmptyState from "../../../components/ui/EmptyState";
import ErrorState from "../../../components/ui/ErrorState";
import LoadingState from "../../../components/ui/LoadingState";
import Pagination from "../../../components/ui/Pagination";
import SearchSelect from "../../../components/ui/SearchSelect";
import Select from "../../../components/ui/Select";
import StackedCell from "../../../components/ui/StackedCell";
import Alert from "../../../components/ui/Alert";
import useDateRangeFilter from "../../../hooks/useDateRangeFilter";
import usePaginatedData from "../../../hooks/usePaginatedData";
import useSessionUser from "../../../hooks/useSessionUser";
import { formatDay } from "../../../utils/format";
import { ATTENDANCE_STATUSES, getLabel } from "../../../utils/labels";
import { isBranchScoped } from "../../../utils/permissions";
import { getAttendanceList } from "../attendanceApi";

const NO_FILTERS = { employeeId: "", branchId: "", status: "", dateFrom: "", dateTo: "" };

// "60" → "60 دقيقة", 0 → nothing.
function minutesText(value) {
  return Number(value) > 0 ? `${value} دقيقة` : "";
}

const COLUMNS = [
  { key: "date", label: "اليوم", render: (row) => formatDay(row.date) },
  {
    key: "employee",
    label: "الموظف",
    render: (row) => <StackedCell main={row.employee?.fullName} sub={<bdi>{row.employee?.code}</bdi>} />,
  },
  { key: "status", label: "الحالة", render: (row) => getLabel(ATTENDANCE_STATUSES, row.status) },
  { key: "lateMinutes", label: "التأخير", render: (row) => minutesText(row.lateMinutes) },
  { key: "overtimeMinutes", label: "الإضافي", render: (row) => minutesText(row.overtimeMinutes) },
  {
    key: "notes",
    label: "ملاحظات",
    render: (row) => <span className="block max-w-xs whitespace-normal">{row.notes}</span>,
  },
];

function AttendanceLog({ branches, employees }) {
  const scoped = isBranchScoped(useSessionUser());
  const { items, meta, filters, loading, error, refreshError, reload, setPage, setPageSize, setFilters } =
    usePaginatedData(getAttendanceList, NO_FILTERS);
  const dateRange = useDateRangeFilter((dates) => setFilters(dates));

  const filtersApplied = Object.values(filters).some(Boolean);
  const anyFilter = filtersApplied || dateRange.touched;

  function clearFilters() {
    dateRange.clear();
    setFilters(NO_FILTERS);
  }

  function renderList() {
    if (loading) return <LoadingState message="جارٍ تحميل سجل الحضور..." />;
    if (error) return <ErrorState message={error} onRetry={reload} />;
    if (items.length === 0) {
      return filtersApplied ? (
        <EmptyState message="مفيش تسجيلات تطابق الفلاتر" action={<ClearFiltersButton onClick={clearFilters} />} />
      ) : (
        <EmptyState message="لسه مفيش استثناءات متسجلة: كل الموظفين حاضرين" />
      );
    }
    return (
      <>
        <DataTable columns={COLUMNS} rows={items} />
        <Pagination meta={meta} onPageChange={setPage} onPageSizeChange={setPageSize} />
      </>
    );
  }

  return (
    <div>
      <div className="mb-4 rounded-card border border-surface-border bg-surface p-4 shadow-card">
        <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {employees && (
            <SearchSelect
              label="الموظف"
              value={filters.employeeId}
              onChange={(value) => setFilters({ employeeId: value })}
              options={employees.map((employee) => ({ value: employee.id, label: employee.fullName, sub: employee.code }))}
              emptyLabel="كل الموظفين"
              placeholder="ابحث بالاسم أو الكود"
            />
          )}
          {!scoped && (
            <Select
              label="الفرع"
              value={filters.branchId}
              onChange={(event) => setFilters({ branchId: event.target.value })}
              options={branches.map((branch) => ({ value: branch.id, label: branch.name }))}
              placeholder="كل الفروع"
            />
          )}
          <Select
            label="الحالة"
            value={filters.status}
            onChange={(event) => setFilters({ status: event.target.value })}
            options={ATTENDANCE_STATUSES}
            placeholder="كل الحالات"
          />
          <DateRangeInputs range={dateRange} />
        </div>
        {anyFilter && (
          <div className="mt-4 flex justify-end">
            <ClearFiltersButton onClick={clearFilters} />
          </div>
        )}
      </div>
      {refreshError && (
        <Alert type="error" className="mb-4">
          {refreshError}
        </Alert>
      )}
      {renderList()}
    </div>
  );
}

export default AttendanceLog;
