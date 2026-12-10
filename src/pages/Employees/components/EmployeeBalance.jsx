// «الرصيد» of an employee in the edit modal (Week 7, FRONTEND_WEEK7_READ_FIRST 0.15): GET /employees/:id "balance" =
// his balance on 1107 سلف وعهد الموظفين (+ عليه = مدين, − له = دائن, 0.00 = nothing). The server's string, never
// computed here. Loaded on its own: the form never waits for it, and a failure shows a short text + retry.
// «كشف حساب» → /employees/:id/statement (reports.accounts OR reports.fleet; PageLink = nothing without them).
// Usage: <EmployeeBalance employeeId={employee.id} />
import { FileText } from "lucide-react";
import BalanceCell from "../../../components/ui/BalanceCell";
import PageLink from "../../../components/ui/PageLink";
import useLoadData from "../../../hooks/useLoadData";
import { getEmployee } from "../employeesApi";

function EmployeeBalance({ employeeId }) {
  const { data, loading, error, reload } = useLoadData(() => getEmployee(employeeId), [employeeId]);

  function renderValue() {
    if (loading) return <p className="text-sm text-slate-500">جارٍ التحميل...</p>;
    if (error) {
      return (
        <p className="text-sm text-slate-500">
          تعذر تحميل الرصيد{" "}
          <button type="button" onClick={reload} className="font-medium text-primary underline">
            إعادة المحاولة
          </button>
        </p>
      );
    }
    return (
      <div className="flex flex-wrap items-center gap-4">
        <BalanceCell value={data.balance} party="employee" />
        <PageLink
          to={`/employees/${employeeId}/statement`}
          fallback={null}
          className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
        >
          <FileText size={16} />
          كشف حساب
        </PageLink>
      </div>
    );
  }

  return (
    <div className="sm:col-span-2">
      <span className="mb-1 block text-sm font-medium text-slate-700">الرصيد</span>
      {renderValue()}
      <p className="mt-1 text-xs text-slate-500">رصيده على حساب سلف وعهد الموظفين: السلف والعجز اللي عليه أو الفلوس اللي ليه</p>
    </div>
  );
}

export default EmployeeBalance;
