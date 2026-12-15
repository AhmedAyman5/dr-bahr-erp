// Leftover check for the whole e2e run (Playwright globalSetup, see playwright.config.js).
//
// The database is NOT empty: it holds the demo data (npm run seed:demo) and EGP. So "no test data
// left" can't mean "the lists are empty". Instead:
//   1. before the run: take a snapshot of every list (+ the stock of every warehouse, + the product
//      units of every product, + the item card of every product in every warehouse);
//   2. after the run (the returned function = global teardown): take it again and compare.
// The run fails when a test
//   - left a record behind        (in "after", not in "before"),
//   - deleted a record that existed before, e.g. demo data (in "before", not in "after"),
//   - modified a record that existed before (its fields differ).
// updatedAt / lastLoginDate are ignored: logging in as admin or a no-op save may touch them.
// isExpired (quotations) is ignored too: the server computes it from today's date, so a run that crosses
// midnight would see it change.
//
// Paginated Week 2 lists (PAGINATED_LISTS) are read page by page (pageSize 100).
// Some leftovers are ALLOWED (records the backend never lets anyone delete, like stock movements):
//   - a NEW quotation (purchase or sales) with status CONVERTED whose notes contain "e2e-" (a converted quotation
//     stays while its invoice is POSTED / CANCELLED; the tests delete their DRAFT invoices, which frees it);
//   - a NEW purchase invoice with status POSTED or CANCELLED whose notes contain "e2e-" (only a DRAFT can be
//     deleted; the tests cancel the ones they posted). DRAFT test invoices are deleted (DELETE /purchase-invoices/:id).
//   - a NEW purchase return with status POSTED or CANCELLED whose notes contain "e2e-" (same rule as the invoices:
//     the tests cancel the returns they posted, DRAFT test returns are deleted). Their invoices are the tests' own.
//   - a NEW sales invoice with status POSTED or CANCELLED whose notes contain "e2e-" (Week 3, same rule).
//   - a NEW sales return with status POSTED or CANCELLED whose notes contain "e2e-" (Week 3, same rule as the
//     purchase returns; their invoices are the tests' own).
//   - a NEW stock transfer with status POSTED or CANCELLED whose notes contain "e2e-" (Week 3, same rule: the test
//     cancels what it posted; it moves only its own products between its own warehouses).
//   - a NEW stock count with status POSTED whose notes contain "e2e-" (Week 3: a count has NO cancel and a POSTED one
//     can't be deleted; it counts only the test's own products in its own warehouse). DRAFT test counts are deleted.
//   - ONE new customer named E2E_CUSTOMER_NAME (helpers.js): the permanent test customer of the sales documents (the
//     backend never deletes a customer that has sales invoices). It is new only on the very first run.
//   - ONE new supplier named E2E_SUPPLIER_NAME (helpers.js): the permanent test supplier of the purchase invoices /
//     returns (Week 4: a supplier with any purchase invoice / return can never be deleted). New only on its first run.
//   - ONE new vehicle with the plate E2E_VEHICLE_PLATE (helpers.js, Week 7): the permanent test vehicle of the
//     vehicle expenses, + what the server makes with it: its warehouse "عربية <plate>" (/inventory) and its custody
//     account "عهدة عربية <plate>" under acc-1106 (/accounts?flat=true). New only on its first run.
//   - a NEW vehicle expense with status POSTED or CANCELLED whose notes contain "e2e-" (Week 7, same rule as the
//     invoices: the test cancels what it posted, a DRAFT is deleted). Same for a NEW vehicle day (prompt 72).
// Those invoices only use the tests' own products / warehouses (the item cards above stay the same) and the
// default currency (a posted invoice locks its currency: the tests' throwaway currency is only used on DRAFTs).
// They are dated 2001 (TEST_DOC_DATE in helpers.js): their own PI-2001-… / PQ-2001-… / PR-2001-… numbers, at the end
// of the lists.
//
// Week 4 (accounting): customers / suppliers carry "balance". A pre-existing party reported "modified" because its
// balance changed means a test left a posted document or an opening balance on it: a real problem, it stays reported.
// The Week 4 lists (week-end test):
//   - /receipt-vouchers, /payment-vouchers (paginated): allowed NEW = POSTED / CANCELLED with "e2e-" in the notes or
//     the reference (whatever a test posts it cancels; a DRAFT left behind is a leftover).
//   - /journal-entries (paginated; reading every page takes ~1.3 s on the local DB): allowed NEW = an automatic entry
//     (sourceType ≠ MANUAL: written by the server for test documents / vouchers / openings, never deletable), a
//     reversal (isReversal) and a MANUAL entry POSTED / CANCELLED with "e2e-" in its description. A NEW MANUAL DRAFT is
//     a leftover; a pre-existing entry that changed (e.g. cancelled) is reported.
//   - /accounts?flat=true: "balance" is ignored for this list only (balances move with every test post / cancel). A
//     new / changed / deleted account is a leftover: the specs MOCK every account write (codes are never reused).
// Week 8: /cash-transfers and /scrap-notes (paginated): allowed NEW = POSTED / CANCELLED with "e2e-" in the notes;
// /maintenance-orders (paginated): allowed NEW = DELIVERED / CANCELLED with "e2e-" in the notes (only a RECEIVED
// order can be deleted).
// Week 10: /purchase-costs (paginated): allowed NEW = POSTED / CANCELLED with "e2e-" in the notes (a DRAFT is deleted).
// After the comparison, GET /accounts/integrity must be ok: every test post / cancel writes entries, and the books must
// stay balanced (entries, ledger, documents ↔ entries, party lines, stock value). A failed check fails the run with
// its name + details.
//
// When the API is down the check is skipped (the backend tests skip themselves too).
import { API_URL, E2E_CUSTOMER_NAME, E2E_SUPPLIER_NAME, E2E_VEHICLE_PLATE } from "./helpers.js";

const LISTS = [
  "/currency",
  "/branch",
  "/inventory",
  "/categories",
  "/item-unit",
  "/products",
  "/customer",
  "/supplier",
  "/employees",
  "/users",
  // Week 4: the flat chart of accounts ("balance" ignored, see LIST_IGNORED_FIELDS).
  "/accounts?flat=true",
  // Week 5: the roles ("usersCount" ignored: test users come and go). A test role is deleted (soft: it leaves the list).
  "/roles",
  // Week 7: the vehicles (a plain array). Only the permanent test vehicle may appear (the vehicle specs are mocked).
  "/vehicles",
];

// Week 2 document lists: data = { items, meta }.
const PAGINATED_LISTS = [
  "/purchase-quotations",
  "/purchase-invoices",
  "/purchase-returns",
  "/sales-quotations",
  "/sales-invoices",
  "/sales-returns",
  "/stock-transfers",
  "/stock-counts",
  // Week 4.
  "/receipt-vouchers",
  "/payment-vouchers",
  "/journal-entries",
  // Week 7.
  "/vehicle-expenses",
  "/vehicle-days",
  // Week 8.
  "/cash-transfers",
  "/scrap-notes",
  "/maintenance-orders",
  // Week 10.
  "/purchase-costs",
];

const IGNORED_FIELDS = new Set(["updatedAt", "lastLoginDate", "isExpired"]);
// Fields ignored on ONE list only: account balances move with every test post / cancel, a role's usersCount with
// every test user.
const LIST_IGNORED_FIELDS = { "/accounts?flat=true": ["balance"], "/roles": ["usersCount"] };

// The allowed leftovers (see the top of this file): a NEW test document that can never be deleted.
function isAllowedLeftover(path, record) {
  const isTestDocument = String(record.notes ?? "").includes("e2e-");
  if (["/purchase-quotations", "/sales-quotations"].includes(path)) {
    return isTestDocument && record.status === "CONVERTED";
  }
  // A count has no cancel: only a POSTED one can stay.
  if (path === "/stock-counts") return isTestDocument && record.status === "POSTED";
  const undeletable = [
    "/purchase-invoices",
    "/purchase-returns",
    "/sales-invoices",
    "/sales-returns",
    "/stock-transfers",
    "/vehicle-expenses",
    "/vehicle-days",
    // Week 8: whatever a test posts it cancels (a DRAFT left behind is a leftover).
    "/cash-transfers",
    "/scrap-notes",
    // Week 10: a posted purchase cost is cancelled, never deleted.
    "/purchase-costs",
  ];
  if (undeletable.includes(path)) {
    return isTestDocument && ["POSTED", "CANCELLED"].includes(record.status);
  }
  if (path === "/maintenance-orders") return isTestDocument && ["DELIVERED", "CANCELLED"].includes(record.status);
  const postedOrCancelled = ["POSTED", "CANCELLED"].includes(record.status);
  if (["/receipt-vouchers", "/payment-vouchers"].includes(path)) {
    const isTestVoucher = isTestDocument || String(record.reference ?? "").includes("e2e-");
    return isTestVoucher && postedOrCancelled;
  }
  if (path === "/journal-entries") {
    if (record.sourceType !== "MANUAL" || record.isReversal) return true;
    return String(record.description ?? "").includes("e2e-") && postedOrCancelled;
  }
  return false;
}

// The permanent test records (helpers.js): each may appear ONCE, on its first run.
function isPermanentRecord(path, record) {
  if (path === "/customer") return record.name === E2E_CUSTOMER_NAME;
  if (path === "/supplier") return record.name === E2E_SUPPLIER_NAME;
  if (path === "/vehicles") return record.plateNumber === E2E_VEHICLE_PLATE;
  if (path === "/inventory") return record.name === `عربية ${E2E_VEHICLE_PLATE}`;
  if (path === "/accounts?flat=true") {
    return record.parentId === "acc-1106" && record.name === `عهدة عربية ${E2E_VEHICLE_PLATE}`;
  }
  return false;
}

// A stable text of a record without the ignored fields (also inside nested objects).
function fingerprint(value, extraIgnored = []) {
  return JSON.stringify(value, (key, field) => (IGNORED_FIELDS.has(key) || extraIgnored.includes(key) ? undefined : field));
}

async function login() {
  const response = await fetch(`${API_URL}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: "admin", password: "admin123" }),
  });
  if (!response.ok) throw new Error(`leftover check: admin login failed (${response.status})`);
  return (await response.json()).data.access_token;
}

async function getList(token, path) {
  const response = await fetch(`${API_URL}${path}`, { headers: { Authorization: `Bearer ${token}` } });
  if (!response.ok) throw new Error(`leftover check: GET ${path} failed (${response.status})`);
  return (await response.json()).data;
}

// Every item of a paginated list (all pages).
async function getAllPages(token, path) {
  const items = [];
  for (let page = 1; ; page += 1) {
    const data = await getList(token, `${path}?page=${page}&pageSize=100`);
    items.push(...data.items);
    if (page >= data.meta.totalPages) return items;
  }
}

// { "<path>": Map(id → fingerprint) }. warehouseIds / productIds: whose stock / units to include
// (the "before" ones; left out → all current ones).
async function takeSnapshot(warehouseIds, productIds) {
  const token = await login();
  const snapshot = {};
  for (const path of LISTS) {
    const records = await getList(token, path);
    const ignored = LIST_IGNORED_FIELDS[path] ?? [];
    snapshot[path] = new Map(records.map((record) => [record.id, fingerprint(record, ignored)]));
  }
  for (const path of PAGINATED_LISTS) {
    const records = await getAllPages(token, path);
    snapshot[path] = new Map(records.map((record) => [record.id, fingerprint(record)]));
  }
  for (const id of warehouseIds ?? snapshot["/inventory"].keys()) {
    const path = `/product-inventory/inventory/${id}`;
    // A warehouse deleted during the run is reported by the /inventory list itself.
    const records = snapshot["/inventory"].has(id) ? await getList(token, path) : [];
    snapshot[path] = new Map(records.map((record) => [record.id, fingerprint(record)]));
  }
  // Product units (Week 2). The primary unit entry has id null: key by itemUnitId (one row per unit).
  for (const id of productIds ?? snapshot["/products"].keys()) {
    const path = `/products/${id}/units`;
    // A product deleted during the run is reported by the /products list itself.
    const records = snapshot["/products"].has(id) ? await getList(token, path) : [];
    snapshot[path] = new Map(records.map((record) => [record.itemUnitId, fingerprint(record)]));
  }
  // Item cards (Week 2): per product × warehouse, the number of movements + the last balance.
  // Movements are never deleted, so a test that moved demo stock shows up here as "modified".
  // The item card also works for a product / warehouse deleted during the run (the list reports that).
  const cards = new Map();
  for (const productId of productIds ?? snapshot["/products"].keys()) {
    for (const warehouseId of warehouseIds ?? snapshot["/inventory"].keys()) {
      const card = await getList(token, `/stock-movements/item-card?productId=${productId}&warehouseId=${warehouseId}`);
      const lastBalance = card.movements.at(-1)?.balanceAfter ?? null;
      cards.set(`${productId} in ${warehouseId}`, fingerprint({ movements: card.movements.length, lastBalance }));
    }
  }
  snapshot["/stock-movements/item-card"] = cards;
  return snapshot;
}

function compare(before, after) {
  const problems = [];
  for (const [path, beforeRecords] of Object.entries(before)) {
    const afterRecords = after[path] ?? new Map();
    // A permanent test record (customer, supplier, vehicle + its warehouse / custody) may appear once (its first
    // run); a second one is a leftover.
    let permanentSeen = false;
    for (const [id, text] of afterRecords) {
      if (beforeRecords.has(id)) continue;
      const record = JSON.parse(text);
      if (isPermanentRecord(path, record) && !permanentSeen) {
        permanentSeen = true;
        continue;
      }
      if (!isAllowedLeftover(path, record)) problems.push(`left behind ${path}: ${text}`);
    }
    for (const [id, text] of beforeRecords) {
      if (!afterRecords.has(id)) problems.push(`deleted (existed before the run) ${path}: ${text}`);
      else if (afterRecords.get(id) !== text) {
        problems.push(`modified (existed before the run) ${path}:\n      before: ${text}\n      after:  ${afterRecords.get(id)}`);
      }
    }
  }
  return problems;
}

// The failed checks of GET /accounts/integrity (Week 4): [] when the books are OK.
async function getIntegrityProblems() {
  const token = await login();
  const integrity = await getList(token, "/accounts/integrity");
  if (integrity.ok) return [];
  return integrity.checks
    .filter((check) => !check.ok)
    .map((check) => `${check.name}: ${JSON.stringify(check.details)}`);
}

async function isApiUp() {
  try {
    await fetch(API_URL, { signal: AbortSignal.timeout(3000) });
    return true;
  } catch {
    return false;
  }
}

export default async function globalSetup() {
  if (!(await isApiUp())) {
    console.log(`[leftover check] skipped: backend not reachable on ${API_URL}`);
    return undefined;
  }
  const before = await takeSnapshot();

  // Global teardown: runs once after all tests.
  return async () => {
    const after = await takeSnapshot([...before["/inventory"].keys()], [...before["/products"].keys()]);
    const problems = compare(before, after);
    const integrityProblems = await getIntegrityProblems();
    const messages = [];
    if (problems.length > 0) {
      messages.push(`[leftover check] the e2e run changed the database:\n  - ${problems.join("\n  - ")}`);
    } else {
      console.log("[leftover check] OK: no test data left, no existing (demo) record deleted or modified.");
    }
    if (integrityProblems.length > 0) {
      messages.push(`[leftover check] GET /accounts/integrity is not ok:\n  - ${integrityProblems.join("\n  - ")}`);
    } else {
      console.log("[leftover check] books OK (integrity)");
    }
    if (messages.length > 0) throw new Error(messages.join("\n"));
  };
}
