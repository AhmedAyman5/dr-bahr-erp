// Plain helpers of the chart of accounts (no React, no API): the visible rows of the tree, the search,
// the branch cash boxes and why an action is blocked. Docs: ../backend/doc/week4/accounts.txt.
//
// The tree = GET /accounts: 5 roots, each node { ...account, children: [...] }, by code.
// The page keeps a Set of COLLAPSED group ids (empty = everything expanded, also for groups added later).
import { VEHICLE_CUSTODY_LOCKED, accountLabel, branchCashId, isVehicleCustody } from "../../utils/accounts";
import { ACCOUNT_TYPES, getLabel } from "../../utils/labels";
import { matchesAllWords } from "../../utils/search";

// A 404 on edit / delete (missing or deleted meanwhile).
export const ACCOUNT_NOT_FOUND = "الحساب غير موجود أو محذوف";

// The branch cash boxes: Map(account id → [branch names]). cashAccountId null = the main cash box.
export function getBranchCashNames(branches) {
  const names = new Map();
  for (const branch of branches) {
    const accountId = branchCashId(branch);
    names.set(accountId, [...(names.get(accountId) ?? []), branch.name]);
  }
  return names;
}

// Arabic-aware search in "<code> <name>" (utils/search.js: "اصول متداوله" finds "11 الأصول المتداولة").
function matchesSearch(account, search) {
  return matchesAllWords(`${account.code} ${account.name}`, search);
}

// While searching: the matches and their ancestors. A matched GROUP keeps its whole branch (all its descendants);
// any other account keeps only its matching descendants.
function filterTree(nodes, search) {
  return nodes.flatMap((node) => {
    if (matchesSearch(node, search)) return [node];
    const children = filterTree(node.children, search);
    return children.length > 0 ? [{ ...node, children }] : [];
  });
}

function addRows(nodes, depth, collapsed, rows) {
  for (const node of nodes) {
    const hasChildren = node.children.length > 0;
    const isOpen = hasChildren && !collapsed.has(node.id);
    rows.push({ ...node, depth, hasChildren, isOpen });
    if (isOpen) addRows(node.children, depth + 1, collapsed, rows);
  }
}

// The rows the table shows, in tree order: each account + depth (0 = a root), hasChildren (a chevron) and isOpen.
export function getVisibleRows(roots, collapsed, search) {
  const nodes = search.trim() ? filterTree(roots, search) : roots;
  const rows = [];
  addRows(nodes, 0, collapsed, rows);
  return rows;
}

// Every group id (for "طي الكل").
export function getGroupIds(nodes, ids = []) {
  for (const node of nodes) {
    if (node.children.length > 0) {
      ids.push(node.id);
      getGroupIds(node.children, ids);
    }
  }
  return ids;
}

// The groups to open when the search changes: the ancestors of every match + a matched group and every group
// under it (its whole branch shows).
export function getSearchOpenIds(roots, search) {
  const ids = new Set();
  if (!search.trim()) return ids;
  function visit(nodes, path) {
    for (const node of nodes) {
      if (matchesSearch(node, search)) {
        path.forEach((id) => ids.add(id));
        getGroupIds([node]).forEach((id) => ids.add(id));
      }
      visit(node.children, [...path, node.id]);
    }
  }
  visit(roots, []);
  return ids;
}

// The account + all its ancestors (to open a parent after an add), [] when it is not in the tree.
export function getPathIds(nodes, id, path = []) {
  for (const node of nodes) {
    if (node.id === id) return [...path, id];
    const found = getPathIds(node.children, id, [...path, node.id]);
    if (found.length > 0) return found;
  }
  return [];
}

// Why an action is blocked ("" = allowed). The server refuses the same cases (400); it also refuses an account
// with journal entries, which the tree does not show. A vehicle's custody (Week 7, a leaf under 1106) goes only with
// its vehicle: no child, no delete, "خزنة / بنك" stays on (renaming stays allowed).
export function getAddChildBlock(account, branchCashNames) {
  if (account.systemKey) return "حساب نظام: لا يمكن إضافة حسابات تحته";
  if (isVehicleCustody(account)) return VEHICLE_CUSTODY_LOCKED;
  if (branchCashNames.has(account.id)) return "خزنة فرع: غيّر خزنة الفرع أولًا";
  return "";
}

export function getDeleteBlock(account, branchCashNames) {
  if (account.systemKey) return "حساب نظام لا يُحذف";
  if (isVehicleCustody(account)) return VEHICLE_CUSTODY_LOCKED;
  if (account.isGroup) return "احذف الحسابات الفرعية أولًا";
  if (branchCashNames.has(account.id)) return "مستخدم كخزنة فرع";
  return "";
}

// "خزنة / بنك" on edit: only on a leaf that is not a system account and not a branch cash box.
export function getCashBlock(account, branchCashNames) {
  if (account.systemKey) return "حساب نظام";
  if (isVehicleCustody(account)) return VEHICLE_CUSTODY_LOCKED;
  if (account.isGroup) return "حساب رئيسي";
  if (branchCashNames.has(account.id)) return "خزنة فرع: غيّر خزنة الفرع أولًا";
  return "";
}

// SearchSelect options of "الحساب الرئيسي" (GET /accounts?flat=true): never a system account or a branch cash box.
export function getParentOptions(accounts, branchCashNames) {
  return accounts
    .filter((account) => !getAddChildBlock(account, branchCashNames))
    .map((account) => ({ value: account.id, label: accountLabel(account), sub: getLabel(ACCOUNT_TYPES, account.type) }));
}
