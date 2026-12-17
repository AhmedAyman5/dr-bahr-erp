// Permission checks on the session user (Week 5). Plain functions, no React.
// user = { id, username, branchId, role: { id, name, isSuperAdmin }, permissions: ["customers.view", ...] }
// (the login answer / GET /auth/me; keys: ../backend/doc/week5/permissions.txt, 102 since Week 11 — never counted).
//
// Usage:
//   hasPermission(user, "sales-invoices.post")                  → show the "ترحيل" button?
//   hasAnyPermission(user, ["reports.accounts", "reports.fleet"]) → at least one of them
//   isBranchScoped(user)  → true = the user works on user.branchId only
//   canViewCost(user)     → false = the server leaves the cost fields out: hide those columns
//
// The system administrator (role.isSuperAdmin) passes EVERY check, whatever its list says.
// A user stored in the OLD format (role = "SUPERADMIN", no permissions) has no permission until
// GET /auth/me replaces it (routes/ProtectedRoute.jsx).

export function hasPermission(user, key) {
  if (user?.role?.isSuperAdmin === true) return true;
  return Array.isArray(user?.permissions) && user.permissions.includes(key);
}

// hasAnyPermission(user, ["reports.accounts", "reports.fleet"]) → true with at least one of them (a page or a button
// the server opens with either key, e.g. كشف حساب الموظف). routes/pagePermissions.js uses it for every page rule.
export function hasAnyPermission(user, keys) {
  return keys.some((key) => hasPermission(user, key));
}

// Without "branches.all" the server limits documents, vouchers, entries and stock to the user's branch.
export function isBranchScoped(user) {
  return !hasPermission(user, "branches.all");
}

// Without "cost.view" the cost keys (costPrice, unitCost, totalCost, ...) are ABSENT from every answer.
export function canViewCost(user) {
  return hasPermission(user, "cost.view");
}
