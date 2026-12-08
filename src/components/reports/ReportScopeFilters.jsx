// The الفرع (+ optional المخزن) Selects of a branch-scoped report (Week 6: daily, sales, purchases, stock, Dashboard).
// Returns grid items: the page puts them in its filters grid.
//   - A scoped user (isBranchScoped: no branches.all): الفرع is shown DISABLED on his branch, and the page sends NO
//     branchId (the server uses his branch). Without a branch → an amber NO_BRANCH_TEXT (the page shows no data: the
//     server would answer 403).
//   - Everyone else: الفرع with "كل الفروع" ("" = the whole company).
//   - المخزن (showWarehouse): his warehouses (scopedWarehouses), only the chosen branch's when one is chosen,
//     "كل المخازن". A branch change clears a warehouse of another branch.
// branches / warehouses = the FULL GET /branch + GET /inventory lists (for names). value = { branchId, warehouseId }.
// Usage:
//   <ReportScopeFilters branches={lists.branches} warehouses={lists.warehouses} value={filters}
//     onChange={(changes) => setFilters({ ...filters, ...changes })} showWarehouse />
import useSessionUser from "../../hooks/useSessionUser";
import { NO_BRANCH_TEXT, isScopedWithoutBranch, scopedWarehouses } from "../../utils/branchScope";
import { isBranchScoped } from "../../utils/permissions";
import Alert from "../ui/Alert";
import Select from "../ui/Select";

function ReportScopeFilters({ branches, warehouses, value, onChange, showWarehouse = false, disabled = false }) {
  const user = useSessionUser();
  const scoped = isBranchScoped(user);

  // The branch the warehouses follow: his own (scoped) or the chosen one ("" = every branch).
  const branchId = scoped ? (user?.branchId ?? "") : value.branchId;
  const warehouseOptions = scopedWarehouses(user, warehouses)
    .filter((warehouse) => !branchId || warehouse.branchId === branchId)
    .map((warehouse) => ({ value: warehouse.id, label: warehouse.name }));

  function changeBranch(nextBranchId) {
    const warehouse = warehouses.find((item) => item.id === value.warehouseId);
    const keepWarehouse = warehouse && (!nextBranchId || warehouse.branchId === nextBranchId);
    onChange({ branchId: nextBranchId, warehouseId: keepWarehouse ? value.warehouseId : "" });
  }

  function renderBranch() {
    if (scoped) {
      // Locked on his branch (a name the full list doesn't have → "فرعك").
      const known = branches.some((branch) => branch.id === user?.branchId);
      const options = known
        ? branches.filter((branch) => branch.id === user.branchId).map((branch) => ({ value: branch.id, label: branch.name }))
        : [{ value: user?.branchId ?? "", label: "فرعك" }];
      return <Select label="الفرع" value={user?.branchId ?? ""} options={options} readOnly onChange={() => {}} />;
    }
    return (
      <Select
        label="الفرع"
        value={value.branchId}
        onChange={(event) => changeBranch(event.target.value)}
        options={branches.map((branch) => ({ value: branch.id, label: branch.name }))}
        placeholder="كل الفروع"
        readOnly={disabled}
      />
    );
  }

  if (isScopedWithoutBranch(user)) {
    return (
      <Alert type="warning" className="col-span-full">
        {NO_BRANCH_TEXT}
      </Alert>
    );
  }

  return (
    <>
      {renderBranch()}
      {showWarehouse && (
        <Select
          label="المخزن"
          value={value.warehouseId}
          onChange={(event) => onChange({ warehouseId: event.target.value })}
          options={warehouseOptions}
          placeholder="كل المخازن"
          readOnly={disabled}
        />
      )}
    </>
  );
}

export default ReportScopeFilters;
