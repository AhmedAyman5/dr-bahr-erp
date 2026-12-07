// Branch scope (Week 5 Task 4): a user without "branches.all" (and not the system administrator) works on
// user.branchId only; the server already limits his lists and refuses another branch (403 / 404). Plain functions,
// no React. For everyone else every function returns the full list / value: nothing changes.
// The FULL GET /branch and GET /inventory lists stay loaded for names (old documents, tables): only the dropdown
// OPTIONS are scoped.
//
// Usage:
//   scopedBranches(user, branches)        → the branch options (his branch only)
//   scopedWarehouses(user, inventories)   → the warehouse options (his branch's only)
//   scopeFormLists(user, lists)           → { ...lists, branches, inventories } scoped: a NEW form then preselects his
//                                           branch by itself (its "only branch" rule) and the branch Select is locked
//   isBranchScoped(user) (utils/permissions) → the branch Select of a form is shown disabled (his branch)
//   isScopedWithoutBranch(user)           → a scoped user whose account has no branch: forms can't be saved
//   inScopeWarehouseId(user, inventories, id) → a warehouse id from a link, or "" when it is not his ("all")
import { isBranchScoped } from "./permissions";

export function scopedBranches(user, branches) {
  if (!isBranchScoped(user)) return branches;
  return branches.filter((branch) => branch.id === user?.branchId);
}

export function scopedWarehouses(user, inventories) {
  if (!isBranchScoped(user)) return inventories;
  return inventories.filter((inventory) => inventory.branchId === user?.branchId);
}

export function scopeFormLists(user, lists) {
  const scoped = { ...lists };
  if (lists.branches) scoped.branches = scopedBranches(user, lists.branches);
  if (lists.inventories) scoped.inventories = scopedWarehouses(user, lists.inventories);
  return scoped;
}

export function isScopedWithoutBranch(user) {
  return isBranchScoped(user) && !user?.branchId;
}

export function inScopeWarehouseId(user, inventories, warehouseId) {
  if (!warehouseId || !isBranchScoped(user)) return warehouseId;
  // A deleted warehouse is not in the list: the page shows it as "(محذوف)" only when it may be his (unknown).
  const warehouse = inventories.find((inventory) => inventory.id === warehouseId);
  return warehouse && warehouse.branchId !== user?.branchId ? "" : warehouseId;
}

// The text of the forms of a scoped user without a branch (the amber alert + the blocked save button).
export const NO_BRANCH_TEXT = "حسابك مش مربوط بفرع: كلّم مدير النظام";
