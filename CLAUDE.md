# CLAUDE.md — Dr. Bahr ERP (Frontend)

Read this file fully before writing any code. It is short on purpose: every rule here matters.

---

## 1. What this project is

- The frontend of **Dr. Bahr ERP**, for an Egyptian import & distribution company (NOT a medical system).
- Stack: **React 19 + Vite + JavaScript (JSX) + Tailwind CSS v4 + React Router + Axios + lucide-react (icons)**.
- The UI is **Arabic only, RTL**. Code (files, variables, functions, comments) is **English**.
- The backend is a separate NestJS API built by Mazen. The backend owns business logic, calculations, validation and the database. The frontend displays data, collects input, calls the API, and handles loading / error / empty / success states.
- The code must stay **simple and beginner-friendly**. The developer is learning React: readable code beats clever code.

Team: Ahmed = frontend, Mazen = backend. Work is delivered in weekly chunks: each week Mazen finishes a backend part + docs, then the frontend builds its pages.

---

## 2. Commands

```bash
npm run dev        # start dev server (http://localhost:5173)
npm run build      # production build — must pass before a task is done
npm run lint       # lint
npm run test:e2e   # browser tests (Playwright) — backend tests need Docker
npm run seed:demo  # demo data (بيانات تجربة) through the API — run once the backend is up; safe to re-run
```

Backend (Ahmed runs it, from `../backend`): `docker compose up -d` → API on `http://localhost:3000`, the ONLY backend (no production server yet). Default local login: `admin` / `admin123` (مدير النظام, `role-superadmin`).

**Demo data** (`scripts/seed-demo.mjs`, see its header): branches, warehouses, products + opening stock, customers, suppliers, employees, USD / EUR, product units (كرتونة / دستة / شوال on 8 STOCK products), 5 users (below) and documents found by their notes:
- 6 quotations "عرض تجريبي N — …": DRAFT, SENT, SENT expired, ACCEPTED, REJECTED, CONVERTED (→ one demo DRAFT invoice);
- 5 invoices "فاتورة تجريبية N — …": POSTED آجل partly paid, POSTED نقدي, POSTED آجل in USD @ 50.5, CANCELLED, DRAFT with expiry dates + batches (posting moves demo stock, never the 4 LOW products);
- 4 returns "مرتجع تجريبي N — …": POSTED linked to invoice 1, DRAFT linked to invoice 2, CANCELLED linked to invoice 1, POSTED not linked (never the USD invoice / the LOW products);
- 6 sales quotations "عرض بيع تجريبي N — …" (Week 3, demo customers): DRAFT, SENT, SENT expired, ACCEPTED, REJECTED, CONVERTED (→ one demo DRAFT sales invoice, نقدي, dated today; never posted, so no stock moves; never the LOW products);
- 4 sales invoices "فاتورة بيع تجريبية N — …" (Week 3, after the purchase returns): POSTED آجل partly paid (5 % + 14 % tax), POSTED نقدي (+ a SERVICE line), CANCELLED, DRAFT (today); price = wholesale × the unit factor, default currency; posting takes a few cartons out of demo warehouses that have them (never the LOW products);
- 3 sales returns "مرتجع بيع تجريبي N — …" (Week 3, after the sales invoices, found by paging the list + notes): POSTED from sales invoice 1, DRAFT from sales invoice 2, CANCELLED from sales invoice 1 (1 carton / box each; reason = a chip text).
- 3 stock transfers "تحويل تجريبي N — …" (Week 3, after the sales returns, found by `?search=` + notes): POSTED العبور (Cairo) → سموحة (Alexandria), DRAFT العبور → مدينة نصر, CANCELLED برج العرب → المنصورة (small quantities the source has, never the LOW products).
- 2 stock counts "جرد تجريبي N — …" (Week 3, after the transfers, found by paging the list + notes: no search): POSTED برج العرب (3 lines counted: −2 عجز, +1 زيادة, 1 مطابق, the rest uncounted), DRAFT المنصورة (2 lines counted + saved); counted = the line's systemQuantity + offset; never the LOW products.
- Users (sent with `roleId`, found by username): log in with `Demo@123` and see their role's pages — mohamed.ali مدير and sara.hassan محاسب (every branch); mahmoud.ibrahim بياع, youssef.adel عرض فقط and khaled.mahmoud أمين مخزن (limited to their employee's branch).
- Week 4 (after the counts): 2 accounts "بنك مصر" (خزنة / بنك, under acc-1102) + "إيجار" (under acc-52) found by name + parentId in `GET /accounts?flat=true`; 1 POSTED manual entry "رأس المال — إيداع في الخزنة" (acc-1101 debit / acc-3101 credit 100,000, dated one day before the earliest demo document, found by `?sourceType=MANUAL&search=`); 3 POSTED vouchers of "فرع القاهرة - مدينة نصر" found by `?search=` + `reference`: "DEMO-RV-1" 1,000 from a demo customer with a debit balance ≥ 1,000, "DEMO-PV-1" 1,000 to a demo supplier with a credit balance ≥ 1,000, "DEMO-PV-2" 250 on acc-5201 "كهرباء" (no such party / parent → "skipped").

Idempotent: it only creates what is missing (looked up by name / code / national ID / username / product + unit / notes; returns + counts: every page of the list, no search), never edits or deletes, never touches EGP or `admin`; a document left half way is moved on with its own actions (status / convert / post / cancel; a count with nothing counted is counted).

---

## 3. API docs = the source of truth

`../backend/` (Mazen's repo) holds `doc/week1/` (`00-overview.txt` = general rules + error shapes, valid in every week; `<module>.txt` = exact endpoints and bodies), `doc/week2/` (`00-overview.txt`; `week2flow.txt` = the WHOLE Week 2 flow, the Week 2 source of truth; module files) and `doc/week3/ … week6/`. This repo is `../frontend/` (GitHub: dr-bahr-erp).

### ⛔ The backend folder is off-limits

- You may **READ** `../backend/` (docs and code) to understand the API. That is all.
- **Never** create, edit, move or delete any file inside `../backend/` — not even a typo fix, a comment, a doc note or a `.env` file. This applies to every tool: file edits, shell commands (`sed`, `echo >`, `rm`, `mv`, ...), and git commands run inside it.
- If something in the backend looks wrong or is missing, **stop and report it to Ahmed** (what, where, and a suggested fix). Never work around a backend bug by changing backend code.

Before building or changing a page, read `doc/weekN/00-overview.txt`, then the week's flow file (Week 2: `week2flow.txt`, Week 3: `week3flow.txt`, all of it), then the module file(s). When two docs disagree, the flow file wins (it was checked against the code) — mention the conflict to Ahmed. Week 3 also has `doc/FRONTEND_WEEK3_READ_FIRST.txt` (what is new / changed; its PART 0 = changes to old screens, done — see §6). Week 4: `doc/FRONTEND_WEEK4_READ_FIRST.txt` (PART 0 = entries 0.1–0.11, old screens, done — see §6) + `doc/week4/week4flow.txt` (the Week 4 source of truth) + `CHANGES_TO_PREVIOUS_WEEKS.txt`. Week 5: `doc/FRONTEND_WEEK5_READ_FIRST.txt` + `doc/week5/week5flow.txt` + `doc/week5/permissions.txt` (every endpoint's key). Mentions of older `FRONTEND_WEEK1` / `2` files are ignored.

- Never invent endpoints, fields, query params or business rules. Use exact URLs and field names as documented.
- If something is missing or unclear in the docs, **stop and ask** instead of guessing.
- Never copy response shapes from memory or from old code — always from the current docs.

### Backend rules every page must respect (week1 overview)

1. Every success response is `{ message, data }`. Lists → `data` is an array (`[]` when empty). Delete → `data` is `null`.
2. **Unknown fields in a request body → 400.** Build every body explicitly from form fields. Never send `id`, `code`, `createdAt`, `updatedAt`, `deletedAt`, `lastLoginDate`, or nested objects (`category`, `product`, `inventory`, ...). IDs that belong in the URL (e.g. `branchId`) never go in the body.
3. `code` is generated by the server → show it **read-only**, never send it.
4. Money / quantity values are **sent as numbers** but **returned as strings** (`"12.5"`): `Number(...)` before sending or calculating; display with `formatNumber` / `formatMoney`.
5. Delete is always a soft delete. Deleted records disappear from lists and get-by-id returns 404.
6. `PATCH` is partial — send only the editable fields. An optional field emptied on PATCH is sent as **`null`** (null clears it; `""` is never sent); on create it is **left out** — `optionalField(value, isEdit)` (`utils/body.js`). Never `null` for a required or money / number field (send `0`) → 400. Nullable fields: branch `address` · customer `taxNumber`, `commercialRecord`, `phone`, `address` · supplier `taxNumber`, `contactPerson`, `phone`, `email` · employee `nationalId`, `jobTitle`, `hireDate` · product `barcode` · user `email`, `employeeId`, `branchId`. Exception: a user's `employeeId` / `branchId` are sent on PATCH **only when changed in the form** (a deleted linked employee is never sent back → no 400).
7. Every endpoint needs a permission (Week 5, `doc/week5/permissions.txt`): without it → 403 FORBIDDEN (Week 5 rules below).
8. Enum fields (e.g. product `itemType`: `STOCK` / `SERVICE`) are **sent and compared as the English value** and **displayed with the Arabic label** from the docs.
9. Every error body is `{ statusCode, message, error, code, field }`. `code` is stable; `message` may change. Translate errors with `code` + `field`, never by parsing `message`. Exception: the "in use" delete messages (BAD_REQUEST, field null) of item units / currencies / customers / suppliers are stable (Mazen, 2026-11-29; Week 4: customer "voucher", supplier "purchase invoice" / "purchase return" / "voucher"): those four pages may read `message` (includes), nothing else. Week 5: the barcode 409 (ALREADY_EXISTS, field barcode) "barcode is already used by <code name (unit)>" is stable too: the product + product unit forms read its prefix (`getBarcodeConflictPlace`, `pages/Products/productUnits.js`) → "الباركود ده مستخدم قبل كده في: <bdi>…</bdi>"; the same-table 409s keep their texts. The import's file errors (400 field "file", import.txt) are stable too: `getImportFieldError` (`pages/Import/importTexts.js`) reads their start ("file is required", "The file must be …", "The file has N rows", "no data rows", "Unknown column" / "Missing column(s)" / "appears twice" + the quoted names, "The file has N error(s)").

### Week 2 rules (purchasing + stock) — details in `week2flow.txt`

1. **Stock is always in the PRIMARY unit** (pieces), even when buying in cartons (`baseQuantity` = quantity × factor). Documents show quantities in the line's unit; stock screens and the item card show pieces.
2. **Only the server moves stock.** Every change is a stock movement (`MOVEMENT_TYPES` in `utils/labels.js`); there is no "create movement" screen; refresh stock screens after an action. Manual stock edit = **تسوية**: `reason` (max 250) is required when quantity or cost changes. `costPrice` is the weighted **average** cost ("متوسط التكلفة").
3. **The server computes ALL totals.** The UI may show a live preview while typing, but displays the server's values after saving. Never send totals (`subTotal`, `taxValue`, `netTotal`, `lineTotal`, `baseQuantity`, ...), `code`, `status` or `createdBy`; status changes only through the action endpoints. **Always send BOTH `discountPercent` and `discountValue`** (create and edit): percent `{ X, 0 }`, amount `{ 0, Y }`, none → both 0. The server stores the COMPUTED amount in `discountValue` (a PATCH with only `discountPercent: 0` would keep 150 of "10% of 1500" as a fixed discount); a percent above 0 wins.
4. **POSTED documents are read-only** (no edit / delete; they can only be cancelled); CANCELLED too. Buttons come from the state machines (week2flow §6); a `StatusBadge` on every document and list row.
5. **Paginated lists**: `?page=&pageSize=` (1–100) → `data = { items, meta: { page, pageSize, total, totalPages } }`: `usePaginatedData` + `Pagination`. Week 1 lists stay plain arrays.
6. **Line errors** use field `"lines.N.<field>"` (N from 0): `getErrorMessage` → "البند رقم N+1: ...", `getLineError(err)` → `{ lineIndex, field }` to highlight the row.
7. **Dates** are sent as `"YYYY-MM-DD"` and come back as `"YYYY-MM-DDT00:00:00.000Z"`: use the first 10 characters (`toDay`, never a `Date`, so the day never shifts). Users see and type **DD/MM/YYYY** (`DateInput`). **Date FILTERS depend on the column** (`utils/dates.js`): a **date-time** column (stock movement `movementDate`) → the LOCAL (Cairo) day boundaries `localDayStartISO(day)` / `localDayEndISO(day)` ("25/11/2026" → `2026-11-24T22:00:00.000Z` … `2026-11-25T21:59:59.999Z`; a plain day would be read as a UTC day and move 00:00–02:00 movements to the previous day); a **date-only** column (`dateFrom` / `dateTo` of quotations, invoices, returns) → the plain `"YYYY-MM-DD"`, NOT those helpers (the backend cuts the value to 10 characters, so `2026-11-24T22:00…` would mean the 24th).
8. Document numbers (`PQ-2026-000001`, `PI-...`, `PR-...`) are generated by the server: read-only, never sent. The one exception to "never send `code`": a currency's `code` (EGP, 3 capital letters) is typed by the user.

### Week 3 rules (sales + stock control) — details in `week3flow.txt`

1. Sales documents (quotation SQ / invoice SI / return SR) are the MIRROR of the purchase ones (same views, buttons, confirms and shared pieces), with `customerId` (العميل, `GET /customer`) instead of the supplier; the stock goes the other way (a posted sale goes OUT, a posted sales return comes back IN).
2. **Costs never come from the user**: the server saves them on post (`stockUnitCost`, `lineCost`, `totalCost`, a transfer's `unitCost`, a count's `difference` / `unitCost`) and computes `grossProfit` on GET `:id`. Never send them; show costs / profit read only on POSTED (and CANCELLED) details, never on a form.
3. Selling price = the user's `unitPrice`. The form only SUGGESTS it (fills an EMPTY price, never overwrites a typed one) from a per-document "فئة السعر": تجزئة / جملة / جملة الجملة, default جملة (an import & distribution company), never sent to the API — `utils/salesPrices.js` (sales quotations + sales invoices).
4. A sales return is ALWAYS linked to a POSTED sales invoice (no "without invoice" mode). A stock transfer is ONE step (no "in transit" / "received"). A stock count is DRAFT → POSTED only: no cancel, the post confirm says it is final.
5. Stock hints (available pieces of the warehouse) warn in amber and never block: the server checks on post.
6. 14 movement types (`MOVEMENT_TYPES`); an ADJUSTMENT with sourceType `"SC"` is shown as "تسوية جرد".

### Week 4 rules (accounting) — details in `week4flow.txt`

1. 25 default accounts with FIXED ids (`utils/accounts.js`: acc-1101 الخزنة الرئيسية · 1103 العملاء · 1104 المخزون · 2101 الموردين; a branch's `cashAccountId` null = acc-1101 → `branchCashId`).
2. The SERVER writes every automatic journal entry (post / cancel of PI PR SI SR ST SC, vouchers, product-inventory, opening balances): the frontend never sends one.
3. Balances, statements and the trial balance are server-computed strings with 2 decimals: never computed in the frontend; `refresh()` after a post / cancel so they follow.
4. A voucher is NOT linked to an invoice (decision 9): an invoice keeps paid / remaining "at posting" ("المدفوع مع الفاتورة" / "المتبقي وقت الترحيل"); the current debt = the party's `balance`.
5. مدين / دائن always through `BalanceCell` / `getBalanceSide`. Vouchers are in the base currency only.

### Week 5 rules (permissions) — details in `week5flow.txt` §1.1, §11

1. The session user (login `data.user` = `GET /auth/me` `data`): `{ id, username, branchId, role: { id, name, isSuperAdmin }, permissions: [62 keys max, sorted] }`. Read it with `useSessionUser()` (re-renders on change), never `user.role` as a string.
2. Checks only through `utils/permissions.js`: `hasPermission(user, key)` (the system administrator passes by `role.isSuperAdmin`, whatever its list), `hasAnyPermission`, `isBranchScoped` (no `branches.all`), `canViewCost` (`cost.view`). An old-format stored user has no permission.
   **Buttons by permission** (prompt 43): no permission → the button / link is NOT shown; a status or data reason → shown DISABLED with the reason (`title`). A `Button to` renders nothing when `canOpenPage` refuses its path ("?…" / "#…" ignored); a text link to ANOTHER module = `PageLink` (plain text when refused; same-module links stay `Link`); `DocumentActions` items carry `permission` (one key) or `permissions` (all required), from week5flow §6.6, in each `<x>Actions.js`; `DocumentRowActions` hides تعديل when the edit page is refused. A row with nothing left → no actions column (`renderActions={undefined}`); a form-only list the user can't use is not loaded (ProductStock: GET /products only with `stock.adjust`). Every record gets "السجل" (`AuditLogButton`, audit.view): details headers (documents, MANUAL entries) + an icon in master-data rows. A page's MAIN data needs only its page key for the 6 default roles; a custom role may get a 403 in secondary parts (stock hints, party balance): shown inline.
3. **Branch scope** (prompt 44, FRONTEND_WEEK5_READ_FIRST PART 4): a SCOPED user = `isBranchScoped(user)` (no `branches.all`, not isSuperAdmin: بياع, أمين مخزن, عرض فقط) works on `user.branchId` only; for everyone else nothing changes. Plain `utils/branchScope.js`: the FULL GET /branch + /inventory stay loaded for names, only the dropdown OPTIONS are scoped (`scopedBranches` / `scopedWarehouses`). Forms: each Form page passes `scopeFormLists(user, data.lists)` to its editor, so a NEW form preselects his branch by its "only branch" rule; the branch Select is shown DISABLED (`BranchWarehouseFields`, both QuotationHeaderFields, VoucherFields, EntryHeaderFields read the session); a manual entry always sends his branch (no "بدون فرع"); transfer "من مخزن" = his warehouses, "إلى مخزن" = all; the count modal / ProductStock / ItemCard / StockMovements list his warehouses (a link's warehouse of another branch → ignored). `isScopedWithoutBranch` → `FormSaveBar` itself shows the amber `NO_BRANCH_TEXT` + blocks حفظ (the count modal / ProductStock: their own). Lists: the BRANCH filter is hidden, a warehouse filter lists his (transfer list filters stay all: the list holds transfers whose source OR destination is his). A transfer whose `fromWarehouse.branch.id` is not his = read only (`isOtherBranchTransfer`: no actions + a gray note, no row تعديل via `hideEdit`, the edit page shows the note). Errors: `FORBIDDEN:<branchId | fromWarehouseId | warehouseId | purchaseInvoiceId | salesInvoiceId>` in `CODE_FIELD_AR` (under the field); another branch's document = 404 = the page's not-found state. Tests: `e2e/branch-scope.spec.js`.
4. **Hidden cost** (prompt 45, FRONTEND_WEEK5_READ_FIRST 0.12 + PART 5): without `cost.view` the server REMOVES (absent, not null) `costPrice`, `unitCost`, `totalCost`, `avgCostAfter`, `avgCost`, `stockUnitCost`, `lineCost`, `grossProfit` at any depth. ONE check per screen: `const showCost = canViewCost(user)` (`useSessionUser`), never "is the key in the answer". `!showCost` → the column / InfoItem / card / cost line is NOT rendered (no "-", no 0, no hint) and a number derived FROM a hidden key goes too (item card قيمة المخزون); what the server still sends stays (unitPrice, lineTotal, netTotal, quantities, a linked return's price = lineTotal / quantity). Never prefill a form from a hidden value (`lineFromServer`: a missing price → ""; ProductStock adjust: no cost input, quantity only; add: the input stays, empty). Request bodies never change. Shared pieces read the session themselves (`StockHint`, `InvoiceCostCard`). Tests: `e2e/cost-hiding.spec.js`.
5. Pages: ONE map `routes/pagePermissions.js` (`getPagePermission` / `canOpenPage`) for the Sidebar AND `PermissionRoute`; a route without a rule is refused. Documents: list + `/:id` = `<m>.view`, `/new` + `/:id/edit` = `<m>.create`.
6. Every full page load runs `GET /auth/me` BEFORE the layout renders (`ProtectedRoute` → SessionCheck: full-screen loading / error + retry; `replaceSessionUser`); right after the login it is skipped.
7. 401 (not the login) → `clearSession()` + `markSessionExpired()` + `/login`, which shows "انتهت الجلسة، من فضلك سجّل الدخول مرة أخرى" once. 403 never logs out: `FORBIDDEN` → "ليس لديك صلاحية لتنفيذ هذه العملية", shown inline by the page (no global toast). 413 (a body over 1mb) → "حجم البيانات المرسلة كبير جدًا" (`getErrorMessage`, before the code).
8. **Default tax on new forms** (prompt 46): a NEW purchase / sales quotation or invoice starts with tax = the company's `defaultTaxPercent` ("14"): the Form page's loader awaits `getDefaultTaxText()` (`services/companySettings.js`, "0" when it fails, never blocks) → `getInitialForm(..., defaultTax)` (also the unsaved-changes baseline). Never on edit, returns or a converted document. **Scan box** (PART 8): the 4 forms pass `barcodeLookup={getProductByBarcode}` (their API file: GET `/products/barcode/${encodeURIComponent(code)}`) to `LinesTable` → `BarcodeScanInput` (§7). Mocked specs: `mockOtherApi` answers GET /settings ("0").

---

## 4. Folder structure

```text
e2e/                     # Playwright tests (§10): helpers.js, global-setup.js (leftover check), <name>.spec.js
scripts/seed-demo.mjs    # demo data (§2)
src/
├── main.jsx · App.jsx · index.css (Tailwind + @theme tokens) · assets/ (global only)
├── services/            # api.js = the ONLY axios instance (baseURL, token, 401) · session.js = token + user (localStorage)
│                        #   · authApi.js (GET /auth/me, PATCH /auth/password) · companySettings.js (GET /settings, cached)
├── routes/              # AppRoutes.jsx (all routes, lazy pages, §6) · RouteError · ProtectedRoute · PublicOnlyRoute
│                        #   · PermissionRoute ("ليس لديك صلاحية") · pagePermissions.js (page → key, canOpenPage)
├── components/
│   ├── layout/          # MainLayout (Suspense around the page) · Sidebar · Header (+ FontSizeMenu, ChangePasswordModal) · PageHeader
│   ├── ui/              # shared UI kit (§7)
│   └── documents/       # shared document pieces (§7) — never call the API
├── hooks/               # useLoadData · usePaginatedData · useAutoHideMessage · useRouteMessage · useDebouncedCallback
│                        #   · useUnsavedChanges · useDateRangeFilter · useProductUnits (§5) · useSessionUser
├── utils/
│   ├── body.js               # optionalField
│   ├── dates.js              # DD/MM/YYYY ↔ "YYYY-MM-DD", toDay, todayDay, localDayStartISO / localDayEndISO
│   ├── documentLines.js      # form line objects: newLine, lineFromServer, filledLineIndexes, validateLines,
│   │                         #   validatePercent, clearChangedLineMarks, getUnitOptions, getBaseQuantityText
│   ├── documentTotals.js     # live totals PREVIEW (the backend formulas): calcLineTotal, calcDocumentTotals, roundHalfUp
│   ├── documents.js          # document headers: discountFromServer, validateDiscountAndTax, withMissing,
│   │                         #   toPartyOptions, getDefaultCurrency, getBranchWarehouses, autoWarehouseId
│   ├── documentStock.js      # "المتاح في المخزن" checks (purchase returns, sales invoices, transfers): toStockMap, piecesByProduct,
│   │                         #   getShortProducts, freeStockItems, getShortLines
│   ├── documentReturns.js    # the LINKED-return math (purchase "من فاتورة" + sales returns): quantitiesFromLines,
│   │                         #   invoiceUnitCost, rowQuantity, sentLineIds, discountShare, getLinkedPreview
│   ├── salesPrices.js        # فئة السعر (sales quotations + invoices): PRICE_LEVELS, applyPriceSuggestions, refillAutoPrices
│   ├── errors.js             # getErrorMessage (Arabic), getLineError, isNotFoundError · errorTexts.js = its Arabic maps
│   ├── format.js             # formatNumber, formatMoney, formatMoney4, formatDate, formatDay, formatDateTime, ...
│   ├── search.js             # matchesAllWords (Arabic-aware client search: SearchSelect, ChartOfAccounts)
│   ├── accounts.js           # Week 4 fixed account ids, accountLabel, accountOption (SearchSelect), branchCashId
│   ├── permissions.js        # hasPermission, hasAnyPermission, isBranchScoped, canViewCost (Week 5)
│   ├── eta.js                # the optional ETA fields of 4 forms: section texts, address fields, getEtaFieldError
│   ├── branchScope.js        # scopedBranches, scopedWarehouses, scopeFormLists, isScopedWithoutBranch, inScopeWarehouseId
│   └── fontSize.js · labels.js (enums + Arabic labels, getBalanceSide) · money.js (validateMoney, toMoneyNumber)
└── pages/               # one folder per page (§5): Branches = reference CRUD page, StockMovements = first paginated list,
                         #   PurchaseQuotations = reference DOCUMENT page, StockCounts (list + modal + sheet), ChartOfAccounts
                         #   (tree), Vouchers (ONE component, two screens), Statements (ONE component, three routes),
                         #   Roles (list + wide checkbox modal), AuditLogs (paginated, filters from a link)
```

Do not add new top-level folders without asking.

---

## 5. Page anatomy (the core rule)

Each page lives in its own folder and is independent from other pages.

```text
pages/Products/
├── Products.jsx        # UI + page state + event handlers
├── productsApi.js      # ALL backend calls of this page (and nothing else)
├── productUnits.js     # optional plain helpers (no React, no API): starting values, checks, field maps
├── use<Thing>.js       # optional page-only hook (e.g. PurchaseInvoices/useDuplicateBill.js); may use this page's API file
├── components/         # optional page-specific pieces, never imported by other pages
└── assets/             # optional, only for the page's own images
```

- **File size**: keep a file under ~250–300 lines; split it by responsibility (a card, a table, plain helpers, a page hook) inside the page folder. Week 1 pages over 300 lines are split the next time they are changed.
- **A shared piece needs two users NOW** (`components/ui`, `components/documents`, `hooks/`, `utils/`); with one user it stays in the page folder. Nothing is shared "for later".
- **`pages/Branches` is the reference CRUD page**: `<Name>.jsx` (list: `useLoadData`, `useAutoHideMessage`, `refresh()` after add / edit / delete) + `<name>Api.js` + `components/<Name>FormModal.jsx` (add + edit in one modal) + `e2e/<name>.spec.js`.
- `<Page>.jsx`: `useState`, the shared hooks, simple functions and conditional rendering. Calls its own `<page>Api.js` only (no axios / `api` import in JSX files). Renders the 4 states: **loading**, **error (with retry)**, **empty**, **data** (shared state components). Week 1 lists filter on the client; paginated Week 2 lists on the SERVER.
- `<page>Api.js` (see `branchesApi.js`): imports `api` from `services/api`; each function **returns the payload** (`response.data.data`); a body is **built explicitly** (`to<Name>Body(form, isEdit)`: unknown fields never sent, numbers converted, optional fields through `optionalField`, money a number — `0` when empty, never `null`). No React state, no UI logic, no `try/catch`. The page's dropdown data is fetched by functions in **this** file (small duplication is OK; importing another page's API file is not).

### Loading data — `useLoadData`, `usePaginatedData`, `useAutoHideMessage` (usage in each hook's header)

Pages never write their own loading code, success-message timer or `useEffect` for loading.
- `useLoadData(loadFn, deps)` → `{ data, loading, error, refreshError, reload, refresh, setData }`; `data` is null until the first answer. Several lists: ONE loader outside the component returning an object (`pages/Inventories`); deps are simple values (`pages/ProductStock`). An answer that arrives after a newer request started is ignored.
- `loading` → `LoadingState` · `error` → `ErrorState onRetry={reload}` · `refreshError` → `Alert type="error"`. `reload()` = the retry button (LoadingState again); `refresh()` = **silent** (the table stays): after every add / edit / delete call `refresh()`, never `reload()`; if it fails the old data stays + `refreshError`. `setData(value)` shows a value you already have (an action's answer), no flash.
- `useAutoHideMessage()` → `[message, show, hide]` (hides after 4 s).
- `usePaginatedData(apiFn, NO_FILTERS)` → `{ items, meta, filters, …, setPage, setPageSize, setFilters }` + `<Pagination meta onPageChange onPageSizeChange />`. The API function receives `{ page, pageSize, ...filters }` (empty removed) and names every param. `setFilters(changes)` **merges** and goes back to page 1 (so does `setPageSize`); a page that no longer exists after `refresh()` jumps to the last page.
- No `eslint-disable` anywhere in `src/`: the hooks are written so the `react-hooks` lint rules pass.

### Paginated list + filters (`pages/StockMovements`, the document lists)

- Empty state "لا توجد ..." vs "لا توجد ... تطابق الفلاتر" + `ClearFiltersButton`; "مسح الفلاتر" also shows under the filters as soon as any filter, date or search text is set. A bad filter (400) shows its Arabic message in `ErrorState`; the filters stay.
- Typed search: shown at once, applied 400 ms after the last key (`useDebouncedCallback`; clearing cancels it).
- Date range: `useDateRangeFilter` + `DateRangeInputs` — sent only when both dates are valid and من ≤ إلى (else "تاريخ البداية بعد تاريخ النهاية"); `clear()` also empties half-typed text. The value sent depends on the column (§3 Week 2 rule 7).
- **Filters from a link** (`?product=<id>&inventory=<id>`): `useSearchParams` read once for the starting filters; the first change clears the query string. An id from the link that is not in the Select (deleted) is added as "(محذوف)". A page whose whole state IS the URL (ItemCard) reads the ids on every render and passes them as `useLoadData` deps.
- A big list keeps its filters in the page and puts the table in `components/<X>Table.jsx` (columns + row actions).

### Document pages (quotations, invoices, returns) — `pages/PurchaseQuotations` is the reference

A document (header + many lines) is NOT a modal: three views (routes) and ONE API file. New documents (sales) copy this:

```text
pages/PurchaseQuotations/
├── PurchaseQuotations.jsx        # list     /purchase-quotations    filters + Pagination
├── PurchaseQuotationForm.jsx     # new/edit /new, /:id/edit          loads the data (+ loadLinesUnits), page states
├── PurchaseQuotationDetails.jsx  # details  /:id                     loads, action handlers, alerts, layout
├── purchaseQuotationsApi.js      # ALL calls of the 3 views (+ dropdown lists, units, the linked invoice)
├── quotationForm.js              # plain: getInitialForm, isFormDirty, getPreview, validateForm, server-error field maps
├── quotationActions.js           # plain: the details buttons from the state machine (→ DocumentActions)
└── components/  QuotationsTable (list) · QuotationEditor (the form state, created once the data loaded: no "copy into
                 state" effects) · QuotationHeaderFields · QuotationInfo + QuotationLinesCard (details)
                 (the convert modal is shared: components/documents/ConvertToInvoiceModal)
```

**Use the shared pieces (§7)** — list: `DocumentRowActions`, `useDateRangeFilter` + `DateRangeInputs`, `ClearFiltersButton`, `toPartyOptions` · form: `useProductUnits`, `LinesTable`, `TotalsBox` (`editor`), `SectionCard`, `SaveErrorAlert`, `FormSaveBar`, `BranchWarehouseFields`, `RadioCards`, `clearChangedLineMarks`, `discountFromServer`, `validateDiscountAndTax`, `withMissing`, `autoWarehouseId` · details: `SectionCard`, `InfoGrid` / `InfoItem`, `AuditInfo`, `LineDiscountText`, `ItemCardButton`, `TotalsBox`, `DocumentActions`, `ConvertToInvoiceModal`, `formatMoney4`.
**Per page on purpose**: columns, filters, texts, loaders, header fields, `getInitialForm` / `isFormDirty` / `validateForm`, each action handler + its confirm texts, `showUpdated` (each clears different data) and the save-error handling — in each editor (purchase returns: its page hook `useReturnSave`), in this order: INVALID_STATUS → a line error → field "lines" → a header field → DOES_NOT_EXIST clears that choice + refreshes the lists (merged into the errors shown before saving).

- **Routes** inside the PermissionRoute group (+ the rule in `pagePermissions.js`), lazy: `/x`, `/x/new` (`key="new"`), `/x/:id`, `/x/:id/edit` (`key="edit"`). The Sidebar link is active on the sub-pages by itself.
- **Full-page form**: `useUnsavedChanges(isDirty)` + `<UnsavedChangesDialog guard={guard} />` (a Sidebar link, the back button and `beforeunload` ask; logout is never blocked). After a successful save: `guard.allowNavigation(); navigate(\`/x/${saved.id}\`, { state: { successMessage } })` — no question.
- **Success messages between views** go through the router state, read with `useRouteMessage()` (shown once, then removed from the history entry: a refresh does not show it again).
- **Lines**: `LinesTable` edits line objects (`utils/documentLines.js`; typed text; `price` = unitPrice / unitCost). Empty rows are ignored (not validated, not sent). EVERY save sends the FULL `lines` array, on edit too (PATCH `lines` REPLACES all lines). Server `lines.N` = the N-th SENT line → `filledLineIndexes(lines)[N]` is its row (highlight + the message under the field). Units per product: `useProductUnits` (the Form page preloads the saved lines' units: `loadLinesUnits`).
- **Totals**: a live preview (`documentTotals.js`) in `TotalsBox` with the discount / tax inputs; the details page shows the SERVER's totals. Both discount fields always sent (§3 Week 2 rule 3).
- **Edit**: only in the editable statuses (another status → a message + "عرض التفاصيل"); 404 → "... غير موجود أو محذوف". Saved choices that are no longer active (supplier, branch, warehouse, product, unit) show as "<name> (محذوف)" in gray (names from the document); the save's DOES_NOT_EXIST clears that choice + refreshes the lists; 409 INVALID_STATUS → `SaveErrorAlert` + "عرض التفاصيل".
- **Details**: buttons from the state machine (`<x>Actions.js` → `DocumentActions`, each with its confirmation). After an action show the document the server returned (`setData`: no flash); 409 INVALID_STATUS or 404 → the Arabic message + a silent `refresh()` so the buttons follow the real status. A 404 from GET `/:id` is not a page error: the loader returns null (`isNotFoundError`) → the not-found state.

**Purchase invoices — what they add** (week2flow §5 steps 7–13, §6.2):
- Editable / deletable only while DRAFT. ترحيل (DRAFT → POSTED: STOCK lines go into the warehouse) and "إلغاء الفاتورة" (POSTED → CANCELLED: the same quantities come out; refused while a POSTED return exists, or INSUFFICIENT_STOCK when part was used). Confirms name the warehouse; the cancel confirm is red "إلغاء الفاتورة" + `cancelLabel: "رجوع"` (two "إلغاء" buttons would be ambiguous).
- **Payment**: `RadioCards` نقدي / آجل, NO default. نقدي → paid = net (no input, "مدفوع بالكامل"; no `paidAmount` in the body, `dueDate` left out / null). آجل → "المدفوع" input in TotalsBox (≤ the preview net) + "المتبقي" + an optional due date (≥ invoice date).
- **Currency**: the default one preselected ("(الأساسية)"); another one needs "1 دولار = [ ] جنيه" (سعر الصرف: required, > 0, 4 decimals). `currencyId` always sent, `exchangeRate` ONLY for a non-default currency. TotalsBox caption "المبالغ بعملة: دولار أمريكي (USD)". Stock costs are always in the default currency.
- **Expiry / batch** UNDER the product (`renderLineDetails` + `LineExpiryFields`; no extra column at 1280×720): `hasExpiryDate` → the date (required) + batch; another STOCK product → "+ رقم التشغيلة" (`getLineLinks`); amber "منتهي الصلاحية" before the invoice date (warning only). DRAFT details: "أدخل تاريخ الصلاحية للبنود: …" + a disabled ترحيل (STOCK lines, like the post).
- **Duplicate supplier bill** (`useDuplicateBill`): leaving رقم فاتورة المورد / choosing the supplier → `?supplierId=&search=`, EXACT match (trimmed, any case) → amber "هذا الرقم مسجل بالفعل في الفاتورة … لنفس المورد". A number not checked yet is checked before saving: a duplicate asks "رقم فاتورة مكرر" (حفظ على أي حال / رجوع). Never blocks; the DRAFT details warn too.
- Convert-to-invoice opens the new invoice with "تم إنشاء الفاتورة … من عرض السعر … — راجعها ثم رحّلها"; "الفاتورة الناتجة" / "من عرض السعر" are links. POSTED details: "عمل مرتجع" → `/purchase-returns/new?invoice=<id>`; the "المرتجعات" rows link to each return (+ "عرض في قائمة المرتجعات" → `/purchase-returns?invoice=<id>`). A movement's document number is `SourceDocumentLink`.

**Purchase returns — what they add** (week2flow §5 steps 11–14, §6.3, §7.2; purchase-returns.txt):
- DRAFT → POSTED (STOCK lines LEAVE at the current average; the average does not change) → CANCELLED (they come back at the same cost; returnable again). Confirms name the warehouse; "إلغاء المرتجع" + `cancelLabel: "رجوع"`.
- **Two kinds, FIXED after creation** (edit shows them read only; to change: delete the draft, create a new one). What loads while the form is filled: `useReturnFormData`.
  - "من فاتورة شراء" (default, recommended): a POSTED invoice (picker = the newest 100 POSTED, an optional supplier narrows it; `?invoice=<id>` preselects and locks it). Loads `GET /purchase-invoices/:id` + `/returnable` (no prices). `InvoiceReturnLines` (in `LinkedReturnLines`): one row per invoice line, "متاح للإرجاع" / "اشتريت · مرتجع سابقًا", a quantity + "الكل", read-only price = round4(lineTotal / quantity); fits 1366 / 1280 at متوسط (tested). Body per line ONLY `{ purchaseInvoiceLineId, quantity, notes? }` (+ `purchaseInvoiceId` again on edit); never supplier / branch / warehouse / product / unit / price / discounts / tax. Preview: the invoice's discount SHARE (round2(subTotal × invoice discountValue / invoice subTotal)) + its tax %, read-only "من الفاتورة". Server `lines.N` = the N-th row WITH a quantity (`sentLineIds`); QUANTITY_EXCEEDED → that row + the returnable loads again. Other DRAFT returns of the invoice → an amber note.
  - "بدون فاتورة": supplier / branch / warehouse + `LinesTable` (`showDiscount={false}`) + the header discount / tax like an invoice.
- Its invoice no longer POSTED (cancelled / deleted meanwhile): amber alert, حفظ / ترحيل disabled with the reason, حذف stays. Post 400 BAD_REQUEST purchaseInvoiceId → "الفاتورة الأصلية لم تعد مُرحّلة" + refresh.
- **Stock hint** (`GET /product-inventory/inventory/:warehouseId`, `utils/documentStock.js` + `returnStock.js` (linked rows), `components/documents/StockHint`): "المتاح في المخزن: 196 قطعة · متوسط التكلفة …" under each product; amber when the return needs more pieces of a product (its lines added up) — a warning on the form; on a DRAFT's details an amber alert + ترحيل disabled. SERVICE: "خدمة — لا تخرج من المخزن".
- **Refund** "المبلغ المسترد نقدًا" in TotalsBox (≥ 0, ≤ the preview net, empty = 0). Returns store NO currency: linked amounts are in the invoice's currency (shown from the invoice); the list shows no currency code.
- The list has no search (the API has none): supplier, status, dates, `?invoice=<id>` (a removable chip). The server orders a return's lines by id: the details number them that way (post errors match).

**Sales documents — what they add** (week3flow W3-3 … W3-14, §6.1–6.3, §7; sales-quotations / sales-invoices / sales-returns.txt): `pages/SalesQuotations`, `SalesInvoices`, `SalesReturns` are COPIES of their purchase pages (every file per page, "Sales" names, SQ / SI / SR codes); everything above applies unless said here:
- **Customer** "العميل" instead of the supplier (`GET /customer`, `toPartyOptions`, `customerId` in the body + filters); texts "أُرسل للعميل" / "فاتورة بيع" / "المتبقي على العميل"; the price column "سعر البيع".
- **فئة السعر** (quotations + invoices, `utils/salesPrices.js`): تجزئة / جملة / جملة الجملة, default جملة on new AND edit, screen only (never sent, not in `isFormDirty`). Suggestion = the product's price × the unit factor (retail: a unit's own `retailPrice` when not null; a non-primary unit needs its units loaded, else nothing). A screen-only `priceAuto` per line: a new / changed product or unit fills an EMPTY or auto price; typing makes it the user's; another level refills only the auto prices; saved lines start as typed; units that load later refill nothing (`e2e/sales-prices.spec.js`).
- **Quotation**: convert = `ConvertToInvoiceModal` → `/sales-invoices/:id` with "تم إنشاء فاتورة البيع SI-… من عرض السعر SQ-… — راجعها ثم رحّلها"; "الفاتورة الناتجة" = a link + StatusBadge.
- **Invoice** = purchase minus supplier bill number / duplicate check / expiry / batch. Stock hint on the form (`useLoadData` of `GET /product-inventory/inventory/<form.warehouseId>`, 404 / no warehouse → none; `utils/documentStock` → `StockHint`, amber, never blocks); DRAFT details: `getShortLines` → amber "الكمية المتاحة في «…» الآن لا تكفي للبنود: …" + ترحيل disabled with the reason; a post INSUFFICIENT_STOCK → the line red + a silent `refresh()`. POSTED: عمل مرتجع (→ `/sales-returns/new?invoice=<id>`) · إلغاء الفاتورة (disabled while a POSTED sales return exists); the "المرتجعات" rows like purchase (`/sales-returns?invoice=<id>`).
- **Return** = the LINKED kind only: no kind RadioCards (`form` has no `kind`), no free lines, no customer / branch / warehouse / discount / tax inputs. Picker العميل ("كل العملاء") + "فاتورة البيع"* (newest 100 POSTED); `?invoice=<id>` / edit lock it. Body per line ONLY `{ salesInvoiceLineId, quantity, notes? }` + `salesInvoiceId` (again on edit). The linked math is shared (`utils/documentReturns.js`). NO stock hint (the goods come IN). Refund "المبلغ المردود للعميل" (≥ 0, ≤ the preview net). Post confirm "بنفس التكلفة التي خرجت بها في الفاتورة"; cancel = out again at the current average (INSUFFICIENT_STOCK → "تم بيع جزء من البضاعة الراجعة…").
- **Costs** (read only, POSTED / CANCELLED, default currency): "تكلفة القطعة" / "تكلفة البند" under each STOCK line's price; invoice: `components/InvoiceCostCard` "التكلفة والربح" after the totals (grossProfit green ≥ 0 / red < 0); return: "تكلفة البضاعة الراجعة" (totalCost) in ReturnInfo.

**Stock transfers — what they add** (week3flow W3-15 … W3-17, §6.4; stock-transfers.txt): `pages/StockTransfers`, the sales invoice structure without customer / payment / currency / price level / totals:
- DRAFT → POSTED (out of "من مخزن" AND into "إلى مخزن" at once, at the source's average) → CANCELLED (back at the same cost; INSUFFICIENT_STOCK when the destination no longer has them). Confirms name both warehouses; "إلغاء التحويل" + `cancelLabel: "رجوع"`.
- Header تاريخ التحويل · من مخزن · إلى مخزن (every warehouse, "<مخزن> — <فرع>"; "إلى" never lists the chosen "من"; a matching "من" clears "إلى") · ملاحظات. Body `{ transferDate, fromWarehouseId, toWarehouseId, notes, lines: [{ productId, itemUnitId, quantity, notes? }] }`. Lines: `LinesTable showPrice={false} showBaseQuantity`, STOCK products only, `validateLines(lines, { requirePrice: false })`, the "من مخزن" `StockHint`; DRAFT details: `getShortLines` like the invoice. No TotalsBox.
- Costs (POSTED / CANCELLED): "تكلفة القطعة" (no line total: the server sends none) + "قيمة التحويل" (totalCost) in TransferInfo and the list. `BAD_REQUEST` + `lines.N.productId` = "لا يمكن تحويل صنف خدمي" (`LINE_CODE_FIELD_AR`).

**Stock counts — what they add** (week3flow W3-18 … W3-21, §6.5; stock-counts.txt): `pages/StockCounts`, a NEW shape — `/stock-counts` (list) + `/stock-counts/:id` (the sheet), no form page:
- "فتح جرد جديد" = `OpenCountModal` (تاريخ الجرد · المخزن "مخزن — فرع" · ملاحظات; POST without lines: the SERVER makes one line per product, `systemQuantity` in pieces) → the sheet. A DRAFT open on that warehouse → amber note + link (still allowed). `BAD_REQUEST warehouseId` = "لا توجد أصناف في هذا المخزن للجرد", handled IN the modal (the shared `CODE_FIELD_AR` pair means "same branch").
- DRAFT `CountSheet`: one input per line in PIECES + "مطابق" (= systemQuantity); Enter / Shift+Enter = the next / previous visible row (the last → "حفظ العد"; Enter never saves). Typed counts = an OVERLAY (`edits`) on the saved values; "حفظ العد" sends ONLY the dirty lines (`PATCH /:id/lines`, empty → `null`; `lines.N` = the N-th SENT). `useUnsavedChanges` while dirty; ترحيل disabled while dirty or nothing saved is counted. Filters follow the SAVED values (no row vanishes while typing); the summary is live.
- "الفرق المبدئي" is a preview: the FINAL difference is against the balance AT POSTING (an ADJUSTMENT «تسوية جرد», sourceType "SC"). POSTED = `CountResultTable` (server difference, unitCost, كارت الصنف). NO cancel: red "ترحيل نهائي". `EditCountModal` = date + notes (the warehouse never changes).

**Week 4 accounting pages** (week4flow + accounts / journal-entries / vouchers / statements.txt; Sidebar group "الحسابات"). Every balance / total is the server's string, never summed; 0 in a مدين / دائن column = EMPTY (`AmountCell blankZero`); a "الإجمالي" row = bold on `bg-slate-50`.
- **Chart of accounts** `/accounts`: ONE loader (tree + branches: "خزنة فرع" = `branchCashId`). Plain `accountTree.js`: tree + a Set of COLLAPSED ids + the search (`matchesAllWords` on "<code> <name>": matches + ancestors) → rows with a depth; `AccountsTreeTable` (chevrons, neutral badges رئيسي / خزنة / بنك / حساب نظام / خزنة فرع, `BalanceCell party="account"`). Row actions stay visible, DISABLED with the reason as the tooltip. `AccountFormModal` (add + edit; from a row the parent is fixed, from the header a SearchSelect of `?flat=true` without system accounts / branch cash boxes): body `{ name, parentId, isCash }`, PATCH only the changed `name` / `isCash`; error texts in the page.
- **Journal entries** `/journal-entries` (+ `/:id`, `/new`, `/:id/edit`): filters search · المصدر (`JOURNAL_SOURCES`) · الحالة · الحساب (leaves) · dates; `?sourceType=&sourceCode=` = a removable chip (another المصدر drops it), opened by `DocumentEntriesButton` on the PI / PR / SI / SR / ST / SC / RV / PV details. Details: an AUTOMATIC entry (sourceType ≠ MANUAL) is read only; MANUAL (`entryActions.js`): DRAFT تعديل · ترحيل · حذف, POSTED non-reversal "إلغاء القيد" (a reversing entry); links عكس قيد / القيد العكسي; line errors `getErrorMessage(err, { lineLabel: "السطر" })` ("lines.N" alone → `{ lineIndex, field: null }`). Manual form = its OWN lines editor (not LinesTable; plain `entryForm.js`): تاريخ* · البيان* (≤ 500) · الفرع (optional); a line = الحساب (leaves without 1104) + العميل* on 1103 / المورد* on 2101 · البيان (≤ 250) · مدين / دائن (typing one clears the other). Empty rows ignored, `lines.N` = the N-th SENT row; live totals in integer cents; < 2 rows or unbalanced → nothing sent. PATCH sends everything (the lines replace); edit only MANUAL + DRAFT.
- **Vouchers** `/receipt-vouchers` · `/payment-vouchers`: ONE component, `type` from the route → the `voucherTypes.js` config (RV / PV, texts, party, `partySign`). Form: الخزنة / البنك (`GET /accounts/cash`) FOLLOWS the branch (`branchCashId`) until picked by hand; نوع الطرف `RadioCards` (a change clears the party); ACCOUNT list = leaves without 1103 / 2101 / 1104 / the chosen cash box; `PartyBalancePreview` (balance now → after). Prefill on /new: `?customer=` / `?supplier=` + `?source=<code>` → the notes, NEVER the amount (decision 9). Body: ONLY the one party id, amount a number, never `voucherType`; PATCH sends everything (emptied reference / notes = `null`); errors `getVoucherErrorMessage`. Links in: SI "تحصيل" / PI "سداد" (POSTED, remaining > 0), Customers "سند قبض", Suppliers "سند صرف".
- **Statements** `/customers/:id/statement` · `/suppliers/:id/statement` · `/accounts/:id/ledger`: ONE `Statement` (`statementKinds.js`), no Sidebar link. Filters من / إلى (plain days) + الفرع (ledger). 404 → "<record> غير موجود أو محذوف"; a ledger 404 with a branch is loaded again without it + "الفرع المختار لم يعد موجودًا". Table (`dense`): التاريخ · رقم القيد · المستند (`SourceDocumentLink`, MANUAL "قيد يدوي") · البيان · مدين / دائن · الرصيد (`showMeaning={false}`); "رصيد أول المدة" row only with a من. Links in: "كشف حساب" (FileText) on customer / supplier / account rows, the voucher party + cash box, the invoices' party balance, a journal line's account.
- **Trial balance** `/trial-balance`: `dateTo` only when set, `includeZero` only when true (a half-typed date sends nothing); alert balanced (green) / not (red + "فتح فحص السلامة"); الحساب → its ledger. **Integrity check** `/integrity-check`: a banner + one `CheckCard` per check in the server's order (`integrityChecks.js`; an unknown name → the name + badge); lists scroll inside (`max-h-96`); a problem's English `problem` = a small ltr detail, never parsed; INVENTORY_VALUE shows only the warehouses with a difference (largest first) + "عرض كل المخازن (N)".
- **A report keeps its last answer while a filter loads** (statements, trial balance, "إعادة الفحص"): the old data stays dimmed (`opacity-60`) + `FiltersStatusRow` ("مسح الفلاتر" / "جارٍ التحديث..."), no full spinner.

**Week 5 admin pages** (roles.txt, audit.txt, FRONTEND_WEEK5_READ_FIRST PART 3 / 6). **Roles** `/roles` (roles.manage): ONE loader (GET /roles + GET /permissions); `RolesTable` (name / description, "كل الصلاحيات" or "N صلاحية", usersCount; the isSuperAdmin row and a role with users: actions disabled with the reason). `RoleFormModal` (`size="xl"`): اسم الدور* · الوصف · `PermissionGroups` (a card per group in the API's order, "تحديد الكل" checked / indeterminate, "N / M", "الصلاحيات المختارة: N من 62", amber hint at 0). Edit opens after GET /roles/:id (`useRoleEditor`: loading / error in the modal, 404 → closes + message + refresh; keys unknown to GET /permissions dropped; its users read only). Body `{ name, description, permissions }` (permissions = ALWAYS the full checked list; description left out / null); texts in `roleForm.js`; saving the session user's own role → `getMe()` + `replaceSessionUser`. **Audit log** `/audit-logs` (audit.view, Sidebar group "الإدارة"): `usePaginatedData` + `AuditFilters` (العملية · المستخدم only with users.manage · نوع السجل · الكود exact, 400 ms · الفرع · من / إلى as plain days: the API reads Cairo days). `?entityType=&entityId=(&entityCode=)` = the starting filters + a removable chip "سجل: …" (another نوع السجل drops it; `entityCode` of the link = chip text only). `AuditDetailsModal` formats `changes` with the plain `auditChanges.js` (unit-checked: `e2e/audit-changes.spec.js`); permission labels only with roles.manage (else the keys, ltr). Labels: `auditLabels.js`; codes in `<bdi>` (a role / warehouse code is an Arabic name).

**Company settings** `/settings` (settings.manage, Sidebar "الإدارة" → "إعدادات الشركة"; settings.txt, PART 7): ONE full page, no modal (`CompanySettings` loads a FRESH GET + updates the cache → `components/SettingsEditor`, `useUnsavedChanges`): cards بيانات الشركة · الشعار (`LogoField`: PNG / JPEG ≤ 512000 bytes checked BEFORE `readAsDataURL`, "إزالة الشعار" → null) · الضرائب والفواتير; a sticky حفظ only (disabled while nothing changed). PATCH = ONLY the changed fields (`getChangedFields`, trimmed; emptied optional → null; `defaultTaxPercent` a number; companyName / tax never null); server field errors in `settingsForm.js` (`SERVER_FIELD_ERRORS`), the rest in the Alert. After a save: `setCompanySettingsCache(saved)` + the saved row is the new baseline; "آخر تعديل" = `formatDateTime(updatedAt)` (updatedBy is an id). Tests: `e2e/settings-barcode.spec.js` (mocked).

**Import from Excel** `/import` (import.run, Sidebar "الإدارة"; import.txt, PART 9): ONE page, 3 `SectionCard`s. 1) `ImportTypeStep`: RadioCards products / customers / suppliers / opening-stock (+ المخزن* = `scopedWarehouses`, loaded only for opening-stock) + "تحميل القالب" (`useTemplateDownload`: blob → "<type>-template.xlsx"; a failed blob = JSON in a Blob → `readBlobError`). 2) `ImportFileStep`: .xlsx ≤ 5 MB checked BEFORE sending; "معاينة" = POST `?dryRun=true` multipart (`file` + `warehouseId`; `importApi.js` sets "multipart/form-data" so axios keeps the FormData and the browser adds the boundary) → "N صف · N سليم · N فيهم أخطاء" + `ImportErrorsTable` (Arabic by code + the server message small ltr). 3) `ImportRunStep`: "استيراد" only after an ok preview; ANY change (type / warehouse / file) clears it; confirm → 201 "تم استيراد N صف" + a link to the list (`/stock?inventory=<id>`); a 400 → the preview cleared + "اعمل معاينة تاني". File / warehouse errors under their field. Tests: `e2e/import-eta.spec.js` (mocked).

**ETA fields** (PART 0 entry 0.14): branch / item unit / customer / product modals end with a `CollapsibleSection` "بيانات الفاتورة الإلكترونية" (open when a field has a value or an error); `utils/eta.js` (texts, `ETA_ADDRESS_FIELDS`, `validateNationalId`, `getEtaFieldError` → under the field); `CUSTOMER_TYPES` / `ETA_CODE_TYPES` in `labels.js`; bodies through `optionalField` (edit sends them as null when empty). Branch delete: 400 BAD_REQUEST `id` = still has warehouses / employees / users → the page's Alert text.

### Adding a new page — checklist

1. Read the module doc(s) in `../backend/doc/`.
2. Create `pages/<Name>/<Name>.jsx` and `pages/<Name>/<name>Api.js`.
3. Add the route (lazy) inside the `PermissionRoute` group in `routes/AppRoutes.jsx` + its rule (path → permission key, from `permissions.txt`) in `routes/pagePermissions.js` (without a rule the page is refused, even for the system administrator).
4. Add the Arabic link to the right group in `NAV_GROUPS` (`components/layout/Sidebar.jsx`).
5. Build the UI with `components/ui/` (+ `components/documents/` for a document).
6. e2e per the TEMPORARY rule (§10): `e2e/<page>.spec.js` only where there is real risk.
7. Run `npm run build` + `npm run lint`. Do not touch unrelated pages.

---

## 6. Core infrastructure (built once — reuse it)

**`services/api.js` + environment**
- `baseURL` = `import.meta.env.VITE_API_URL` — never hard-code a URL. The request interceptor adds `Authorization: Bearer <token>` (`session.js`); a **401** (except the login request) → `clearSession()` + `markSessionExpired()` + `/login`. Pages and API files never read the token or set headers.
- `.env.local` (git-ignored, per developer) → `VITE_API_URL=http://localhost:3000`; `.env.example` (committed) = the template with safe values. There is **no deployed backend**: use the local Docker backend only; the Railway URL in the backend docs is dead. A future production URL goes in the hosting dashboard (e.g. Vercel), never in a committed file. Restart `npm run dev` after changing env vars. Everything `VITE_` ends up in the bundle → never secrets.

**Routes (`routes/AppRoutes.jsx`)**: a data router (`createBrowserRouter` + `RouterProvider`), needed by `useBlocker`. **Pages are lazy** (`lazy(() => import(...))`, one file each in the build); `MainLayout` wraps `<Outlet />` in `<Suspense fallback={<LoadingState />}>`: a deep link shows Sidebar + Header + LoadingState, a link click keeps the current page until the next is ready, a failed download shows RouteError inside the layout. Login, Home, NotFound, the layout and the guards stay in the main file. Never raise `chunkSizeWarningLimit`.

**Auth**
- Login: `POST /auth/login` `{ username, password }` → `data = { access_token, user }` (the user object: §3 Week 5 rule 1). `session.js`: `saveSession(token, user)`, `getToken()`, `getUser()`, `clearSession()`, `isLoggedIn()`, `isSessionChecked()` (the user came from the server in this page load), `replaceSessionUser(user)` (GET /auth/me), `updateSessionUser(changes)` (Users page), `markSessionExpired()` / `takeSessionExpired()` (sessionStorage, read once by the login page).
- `/login` is public and outside `MainLayout`; all other pages are behind `ProtectedRoute` (+ GET /auth/me once per full load). Logout lives in the Header only (`clearSession()` → `/login`). There is no signup (removed by the backend). Header: username + the role name (small gray) + حجم الخط + "تغيير كلمة المرور" (`ChangePasswordModal`: body ONLY `{ currentPassword, newPassword }`, errors under the field, success = "تم تغيير كلمة المرور", stays logged in).
- Access checks (logged in / out / permission) live inside the guard components (`ProtectedRoute`, `PublicOnlyRoute`, `PermissionRoute`) so they run on every render — never inline in `AppRoutes` JSX (stale value → redirect loops).

**Permissions (`routes/pagePermissions.js`)**: one table path → key (`:id` = any part, a rule covers its sub-pages, the longest match wins); `/` is always allowed, an unknown path refused. The Sidebar shows an item when `canOpenPage(user, item.path)` (empty groups hidden); a refused page by URL → "ليس لديك صلاحية لعرض هذه الصفحة" (`PermissionRoute` → `pages/NoPermission`, no page code / API call) + a link home. Buttons inside pages: `hasPermission(user, key)` (§3 Week 5 rule 2: hidden without the key). Never check `role.id` / a role name; do not invent permissions.

**Users page (Week 5)**: `roleId` (required) + `role { id, name, isSuperAdmin }`; الدور = GET /roles (one loader with the lists; a deleted saved role → "<name> (محذوف)"). Own row: حذف disabled, الدور read only. A session user who is NOT a system administrator: no isSuperAdmin role in the Select, تعديل / حذف disabled on a system administrator's row. A role without `branches.all` (not isSuperAdmin) → الفرع* + client error when there is neither a branch nor an employee. Server errors: page texts in `pages/Users/userRules.js` (roleId / branchId under the field, the rest in the Alert; its `BAD_REQUEST:branchId` replaces the global one on this page only). The backend now blocks deleting yourself / the last system administrator and frees a deleted user's email + employee (`BELONGS_TO_DELETED` only for the username: generic text). Saving yourself → `updateSessionUser({ username, role })` (the role object).

**Old screens changed by Weeks 2–4** (week2flow §12, FRONTEND_WEEK3 / WEEK4_READ_FIRST PART 0)
- ProductStock: edit = **"تسوية الرصيد"** (`SlidersHorizontal`): required "سبب التسوية" (max 250) with chips جرد / تالف / خطأ في الإدخال; only the changed quantity / cost + `reason` sent; حفظ disabled while nothing changed; `costPrice` = "متوسط التكلفة"; SERVICE stays hidden in "add".
- Products: edit loads `GET /products/:id`; non-empty `units` → the primary unit is read-only; row action "الوحدات" (`Boxes`, disabled for SERVICE) → `ProductUnitsModal` (API functions in `productsApi.js`). Delete: BAD_REQUEST `id` = "له رصيد في مخزن"; the confirm says its units go with it.
- Delete messages read from `message` (the §3 exception): Item Units (الوحدة الأساسية / وحدات الأصناف), Customers (sales invoices, vouchers), Suppliers, Currencies (purchase vs sales invoices); the old text is the fallback. Customers / Suppliers: field "id" = balance ≠ 0 (the sentence built from the row); a locked opening balance (BAD_REQUEST `openingBalance`) under its input; last column "الرصيد" (`BalanceCell`).
- Deleting a converted DRAFT purchase invoice puts its quotation back to «مقبول»: the confirm + the success message say so. Movement types + "تسوية جرد" (`MovementTypeBadge` `sourceType`; `getMovementReason` hides a count's reason).
- Branches: column + EDIT-only Select "خزنة الفرع" (`GET /accounts/cash`; `cashAccountId` sent only when changed, acc-1101 → null; no list → read only); its errors under the field.
- Invoice details: "رصيد العميل / المورد الآن"; POSTED / CANCELLED payment rows "المدفوع مع الفاتورة" / "المتبقي وقت الترحيل". Sales: a DRAFT over the credit limit (`creditLimit.js`: balance + remaining × rate > limit > 0) → amber `CreditLimitAlert` + ترحيل disabled (the stock reason wins); post `CREDIT_LIMIT_EXCEEDED` → refresh. Purchase: post BAD_REQUEST `supplierInvoiceNumber` (a POSTED duplicate bill) → message + refresh. Returns: BAD_REQUEST `returnDate` (before the invoice) under the field on save, in the action Alert on post.

### Errors — `utils/errors.js` (functions) + `utils/errorTexts.js` (the maps)

`getErrorMessage(error, options)` always returns **Arabic**, built from `code` + `field` (codes: the weeks' overviews):
- `ERROR_AR`: one message per `code` (`VALIDATION_FAILED`, `DOES_NOT_EXIST`, `BAD_REQUEST`, `UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`, `ALREADY_EXISTS`, `BELONGS_TO_DELETED`, `INTERNAL_ERROR`, `INVALID_STATUS`, `INSUFFICIENT_STOCK`, `QUANTITY_EXCEEDED`, `CREDIT_LIMIT_EXCEEDED`, `UNBALANCED_ENTRY`), `{field}` as a placeholder, texts from the backend doc. `FIELD_AR`: the Arabic label per field (unknown → "أحد الحقول", never raw English).
- `CODE_FIELD_AR`: an exact message for a header `"<code>:<field>"` (e.g. `"BAD_REQUEST:primaryItemUnitId"`; the Users page has its own texts: `userRules.js`). A message that makes sense on one form only stays in that form (`VALIDATION_FAILED` + `reason` in `StockFormModal`: returns have a `reason` too).
- `LINE_CODE_FIELD_AR`: the same for a line field (key without `lines.N.`): `BAD_REQUEST` + `itemUnitId` = "the product's primary unit" on product units but `lines.N.itemUnitId` = "unit not defined for this product" — told apart by the field, never the message. Every text must be true for EVERY case its code can mean (`VALIDATION_FAILED` + `lines.N.quantity` = 0, negative OR > 4 decimals). No dead entries (a percent > 100 comes as VALIDATION_FAILED, never BAD_REQUEST).
- `"lines.N.<field>"` → "البند رقم N+1: …"; `getLineError(error)` → `{ lineIndex, field }` or null. `isNotFoundError(err)` = a 404.
- No response (server down / network) → "تعذر الاتصال بالخادم، تحقق من الاتصال وحاول مرة أخرى". Login `UNAUTHORIZED` (`{ context: "login" }`) → "اسم المستخدم أو كلمة المرور غير صحيحة". Unknown / missing `code` → the `INTERNAL_ERROR` message. `ALREADY_EXISTS` + `code` → "تعذر إنشاء كود تلقائي، اضغط حفظ مرة أخرى" (a fallback: the server retries random codes; Currencies' typed code: `CurrencyFormModal`).
- `DOES_NOT_EXIST` = an id in the body is missing **or deleted** → "<label> غير موجود أو محذوف": a form with dropdowns stays open with the error, clears that choice and calls `onRefreshLists()` (the page's silent `refresh()`), so the item leaves the Select.
- Never show raw English backend messages. Add new codes / field labels to the maps when new docs arrive.

### Font size, formatting, money inputs

- **حجم الخط** (`utils/fontSize.js` + `FontSizeMenu`): Header button (`ALargeSmall`, "حجم الخط") → صغير · متوسط · كبير (checked; arrows / Enter / Escape; closes on an outside click). Sets the ROOT font size: 14 / 16 / 18px (متوسط = the design); everything is rem, so text, spacing and controls scale. Saved per device (`"ui.fontSize"`: `small` / `medium` / `large`, unknown → medium; logout keeps it), applied in `main.jsx` before the first render. **Never hard-code px for text or spacing** (`text-[13px]`, `w-[220px]`, inline `style` sizes); Lucide `size={n}` is the one px value. At كبير a wide table may overflow at 1280px: the DataTable fade + sticky actions column handle it; modals scroll inside.
- **Formatting** (`utils/format.js`, Western digits, `ar-EG-u-nu-latn`): `formatNumber`; **every money value** → `formatMoney` (always 2 decimals, thousands separator, no symbol, invalid → `-`; in tables inside `<span dir="ltr">` so a minus stays left); `Decimal(18,4)` values (prices, unit costs, line totals, exchange rate) → `formatMoney4` (2–4 decimals); `formatDate` "21 نوفمبر 2026"; `formatDay` for an API calendar day.
- **Money inputs** (`utils/money.js`): DB money is `Decimal(18,2)` (customers, suppliers) or `Decimal(18,4)` (product prices, `reorderLimit`). The form keeps the typed text: add mode `"0"`, edit mode the API string, empty = 0 (a **required** money field, e.g. product prices, starts empty: "السعر مطلوب" before `validateMoney`). `<Input inputMode="decimal" dir="ltr" />` (also phone, email, tax number, commercial record). `validateMoney(text, { min, maxDecimals })` in `validate()` (a number, ≤ `maxDecimals` decimals (default 2), ≤ `18 - maxDecimals` digits before the point, `min` mirrors the backend, e.g. `{ min: 0 }`); `toMoneyNumber(text, { maxDecimals })` in the body builder (`""` → `0`, never a string). `Decimal(18,4)` → `{ maxDecimals: 4 }` everywhere (see `pages/Products`).

---

## 7. Shared UI kit — `components/ui/` and `components/documents/`

Always check these folders before writing UI; reuse instead of re-creating. Usage is in each file's header.

| Component | Use |
| --- | --- |
| `Button` | `primary` / `secondary` / `danger` / `danger-ghost` / `ghost`; `loading`; `to="/x"` = a real link styled as a button (renders NOTHING when `canOpenPage(user, to)` refuses it); `size`: `md` (default, text) · `sm` (compact text, Pagination) · `icon` (square `p-2`: EVERY icon-only button, with `title` + `aria-label`). The padding comes only from `size`: never `px-*` / `py-*` / `!` in a Button's `className` |
| `Input`, `Select`, `Textarea` | `label`, `required`, `error`, `readOnly` |
| `DateInput` | **every date field** (never `<input type="date">`): DD/MM/YYYY typed with slashes, paste "25/11/2026" / "2026-11-25", calendar button. `onChange(value, { invalid })` with `"YYYY-MM-DD"` (or `""`); while the text is not a real date `value` is `""` and `invalid` true: store both and block saving while `invalid` (`EmployeeFormModal`). Shows "تاريخ غير صحيح" itself |
| `DateRangeInputs` · `ClearFiltersButton` | a list's من / إلى تاريخ (`range` = `useDateRangeFilter`) · "مسح الفلاتر" |
| `RadioCards` | a choice as cards with a hint: `legend`, `name`, `options [{ value, label, hint }]`, `value`, `onChange`, `required`, `error`, `disabled`, `className`, `columnsClassName` (default `sm:grid-cols-2`; 3 options: `sm:grid-cols-3`) |
| `Modal` · `ConfirmDialog` | dialog shell (`size` sm · md · lg · xl; unsaved-changes check, below) · confirmations, red button that names the action |
| `DataTable` | `columns` (`render(row, index)`, a JSX `label` may wrap) + `rows` + `renderActions(row, index)`; `dense`, `rowClassName`, `actionsLabel`, `rowKey`. Overflow → sideways scroll + a soft RTL-aware fade on the hidden side; the actions column is sticky (no change when it fits) |
| `AmountCell` · `FiltersStatusRow` | a money cell (ltr, no wrap; `blankZero` = 0 shown empty, `total` = bold + always shown) · the row under a report's filters: "مسح الفلاتر" + "جارٍ التحديث..." while it reloads |
| `CollapsibleSection` | a form part behind a header button (ChevronDown, `aria-expanded`): `title`, `note`, `defaultOpen`, `forceOpen` (an error inside), `className`; closed = not rendered (the parent keeps the state) |
| `StackedCell` | main value + a small gray line: `<StackedCell main={row.name} sub={row.category?.name} />` (no `sub` → one line) |
| `SearchInput` · `SearchSelect` | search box · a dropdown you type in: Select props + `options [{ value, label, sub?, keywords? }]`, `onChange(value)`, `emptyLabel` ("كل الموردين"), `missingLabel` ("<name> (محذوف)"), `aria-label` in cells; ignores case / Arabic letter forms / Arabic-Indic digits (`utils/search.js`, also for a page's own client search); ↓ ↑ Enter Escape Tab; drawn in a portal |
| `Alert` · `LoadingState` · `ErrorState` · `EmptyState` | inline messages · the page states (ErrorState has a retry) |
| `BalanceCell` · `BalancePreview` | balance in a table (amount + مدين / دائن badge + meaning; `party="account"` + `accountType`: the side by the type, no meaning; `showMeaning={false}` hides the meaning line (a statement's running balance); `large` = a big amount) · live preview under a balance input |
| `StatusBadge` · `MovementTypeBadge` | document status (`status="POSTED"` → "مُرحّل", `expired` → "منتهي") · movement type (IN green, OUT red, تسوية gray; optional `sourceType`: ADJUSTMENT + "SC" → "تسوية جرد") |
| `PageLink` | a text link to another module's page: a `Link` when `canOpenPage` allows it, else the plain text (`dir` / `title` kept; `fallback={null}` = nothing, for a link-only hint) |
| `SourceDocumentLink` · `ItemCardButton` | a movement's / entry's document number (PI / PR / SI / SR / ST / SC / RV / PV → a `PageLink`, others plain, none "-") · the "كارت الصنف" icon of a row (`productId`, `warehouseId`, `label`) |
| `Pagination` · `UnsavedChangesDialog` | "إجمالي: N", 20 / 50 / 100, "صفحة X من Y", السابق / التالي · the question of `useUnsavedChanges` (red "تجاهل التغييرات" / "البقاء في الصفحة") |

**`components/documents/`** — presentational, never import the API (the page passes data + callbacks):

| Component | Use |
| --- | --- |
| `LinesTable` | the editable lines: الصنف (SearchSelect: name / code / barcode) · الوحدة (primary first, "كرتونة (12 قطعة)") · الكمية · `priceLabel` · خصم البند (% / مبلغ, `showDiscount`; `showPrice={false}` hides price + discount + الإجمالي: transfers, validated with `validateLines(lines, { requirePrice: false })`) · `extraColumns` · الإجمالي (preview) · delete. `lines`, `onChange`, `products`, `unitsByProduct` + `onLoadUnits`, `errors`, `highlightIndex` (red row, scrolled into view), `disabled`, `showBaseQuantity` ("= 120 قطعة"), `renderLineDetails` (fields UNDER the product), `getLineLinks` ("+ …" links), `barcodeLookup` (the scan box above; `onChange(lines, scan)`: sales editors pass `withScannedUnit(unitsByProduct, scan)` to the price suggestion). Built on DataTable. Its own parts: `LineDiscountInput`, `LineNotesInput` (also InvoiceReturnLines) |
| `TotalsBox` | الإجمالي · الخصم · الضريبة · الصافي (money in `<span dir="ltr">`); details = the server's values; `editor` = discount (نسبة / مبلغ) + tax inputs ("معاينة"); `extraRows` (`{ key, label, value, strong?, hint? }` or an input row); `currencyCaption` (default "المبالغ بالعملة الأساسية"); linked return: `preview` + `ratesNote` |
| `DocumentActions` | `[{ key, label, icon, variant, to \| onClick, confirm?, disabled?, title?, permission? \| permissions? }]` (a missing key hides the action); `confirm.cancelLabel` (default "إلغاء"); `disabled` + `title` = visible but unusable, reason as tooltip; all disabled while one runs; the page shows errors |
| `DocumentRowActions` | a list row's عرض + تعديل (disabled with `blockedTitle` when not editable) |
| `SectionCard` · `InfoGrid` / `InfoItem` · `AuditInfo` | a titled white card · read-only fields (`wide` = a whole row) · أنشأه / آخر تعديل / رحّله / ألغاه (`feminine` → أنشأها …) |
| `LineDiscountText` · `SaveErrorAlert` · `FormSaveBar` | a saved line's "10%" / amount / "—" · a form's top error (+ "عرض التفاصيل") · the sticky حفظ / إلغاء bar (`saveDisabled`, `blockedTitle`; a scoped user without a branch: amber alert + حفظ blocked by itself) |
| `utils/branchScope.js` (plain) | branch scope of the forms / filters (§3 Week 5 rule 3): `scopedBranches(user, branches)`, `scopedWarehouses(user, inventories)`, `scopeFormLists(user, lists)`, `isScopedWithoutBranch(user)` + `NO_BRANCH_TEXT`, `inScopeWarehouseId(user, inventories, id)` (a link's id, "" when another branch's) |
| `BranchWarehouseFields` | الفرع* + المخزن* of a header (the branch's warehouses, "لا توجد مخازن في هذا الفرع", "(محذوف)") |
| `BarcodeScanInput` | "مسح باركود" (rendered by LinesTable with `barcodeLookup`; products.view only): Enter → `lookup(code)`; never submits the form, read only while loading, disabled while saving. Found → the row like a manual pick (`addScannedLine`: the same product + unit → quantity + 1, else the first empty row / a new one; quantity 1; unit null = the primary unit), the box cleared + focused, green "اتضاف: … — …" / "زادت الكمية: …"; 404 "الباركود ده مش متسجل" / not in the form's products "الصنف ده مش متاح في المستند ده" (red, code selected, focus kept) |
| `services/companySettings.js` | `getCompanySettings()` = GET /settings ONCE per page load (one shared promise; per session token, a failure not kept) · `setCompanySettingsCache(row)` (settings page) · `getDefaultTaxText()` ("14", "0" on a failure) |
| `StockHint` | under a product of a line that takes goods OUT (purchase return, sales invoice, transfer): "المتاح في المخزن: 196 قطعة · متوسط التكلفة …" + amber "الكمية أكبر من المتاح في المخزن" (`short`); SERVICE "خدمة — لا تخرج من المخزن". `itemType`, `stock` (a `toStockMap` entry), `stockReady`, `unitName`, `short` |
| `AuditLogButton` | "السجل" (audit.view only) → `/audit-logs?entityType=&entityId=&entityCode=`: `entityType` (the backend name: `PurchaseInvoice`, `Customer`, `AppRole`…), `record`, `entityCode` (default `record.code`; User → username, AppRole / Inventory → name, ProductInventory → the product code); `icon` = the row icon (`title` "السجل") |
| `DocumentEntriesButton` | "عرض القيد" (POSTED) / "عرض القيود" (CANCELLED) in a details header after `DocumentActions` (PageHeader's action wraps): `sourceType`, `document` → `/journal-entries?sourceType=&sourceCode=`; nothing for DRAFT |
| `ConvertToInvoiceModal` | "تحويل لفاتورة" of a quotation (purchase / sales): `quotation`, `title`, `intro`, `convert(form, needsWarehouse)` → `{ quotation, invoice }` and `loadInventories()` (the page's own API functions), `onClose`, `onConverted(result)`, `onStatusConflict(message)`. Payment RadioCards with NO default, invoice date = today, the warehouse only when the quotation has none |

Layout: `MainLayout` (Sidebar + Header + `<Outlet />`), `PageHeader` (title (may be JSX), subtitle, action slot, `back={{ to, label }}`). Pages never import or render `MainLayout`, Sidebar or Header.

**Unsaved changes in modals** — built into `Modal`, never copy it: `dirty={isDirty}` (closing with X / إلغاء / Escape first asks "تجاهل التغييرات": "لديك تغييرات غير محفوظة. هل تريد إغلاق النموذج بدون حفظ؟"; an untouched form closes directly) · `cancelLabel="إلغاء"` (Modal renders the cancel button; no own cancel in `footer`) · `closeDisabled={saving}` · the submit button in `footer` with `type="submit" form="<form id>"` (Enter submits; see `BranchFormModal`). **List + form in ONE modal** (never a modal on a modal): a `formOpen` view flag; form view passes `cancelLabel="رجوع"` + `onCancel={backToList}` (X / Escape close the whole modal; both ask when `dirty`); the list uses `useLoadData` + silent `refresh()` (`ProductUnitsModal`).

---

## 8. Arabic, RTL & design

- `index.html` has `<html lang="ar" dir="rtl">`; do not add `dir` on components. Every user-facing string is short, natural business Arabic ("إضافة فرع", "حفظ", "إلغاء", "جارٍ التحميل..."); API field names stay as they are in code.
- Logical Tailwind utilities (`ms-*`, `me-*`, `ps-*`, `pe-*`, `start-*`, `end-*`, `text-start`), never `ml/mr/pl/pr/left/right`. Font: Cairo (`--font-sans`). Icons: `lucide-react` only; directional icons point the right way in RTL.

| Token class | Meaning |
| --- | --- |
| `bg-primary`, `hover:bg-primary-hover`, `text-primary`, `bg-primary-soft` | main blue actions / active nav (never `blue-600`) |
| `bg-slate-50` · `bg-white` + `border-slate-200` | app background · cards, tables, modals |
| `text-slate-900` / `text-slate-500` | main / secondary text |
| `red-600` / `red-700` · `green-*`, `amber-*` | danger · success / warning only |
| `bg-sky-600` / `bg-violet-600` + `text-white` | مدين (debit) / دائن (credit) ONLY |

**Document status** (only in `StatusBadge`: soft background + border + dark text, `rounded-full text-xs`, never the solid sky / violet):

| Status | Classes | Meaning |
| --- | --- | --- |
| DRAFT مسودة | `border-slate-200 bg-slate-100 text-slate-700` | saved, no effect yet |
| SENT مُرسل · ACCEPTED مقبول | `border-blue-200 bg-primary-soft text-primary` | quotation moving forward |
| POSTED مُرحّل | `border-green-200 bg-green-50 text-green-700` | final, stock moved |
| REJECTED مرفوض · CANCELLED ملغي | `border-red-200 bg-red-50 text-red-700` | stopped / reversed (muted red) |
| CONVERTED تم التحويل لفاتورة | `border-purple-200 bg-purple-50 text-purple-700` | quotation became an invoice |
| منتهي (quotation `isExpired`) | `border-amber-200 bg-amber-50 text-amber-700` | warning only, blocks nothing |

**Stock movements**: `MovementTypeBadge` uses the same soft classes — IN (`STOCK_IN_TYPES`: رصيد افتتاحي، شراء، إلغاء مرتجع شراء، إلغاء فاتورة بيع، مرتجع بيع، تحويل وارد، إلغاء تحويل صادر) green · OUT (`STOCK_OUT_TYPES`: مرتجع شراء، إلغاء فاتورة شراء، بيع، إلغاء مرتجع بيع، تحويل صادر، إلغاء تحويل وارد) red · تسوية (and تسوية جرد) slate. Signed quantities `+120` `text-green-700` / `-24` `text-red-700` (`<span dir="ltr">`, `formatQuantity`, up to 4 decimals); quantity 0 → gray "تعديل تكلفة". Unit / average cost `formatMoney4`; totals `formatMoney`.

Style: clean, calm, professional ERP — light shadows, `rounded-lg`, no gradients (the one exception: the DataTable overflow fade), no heavy animations; desktop, laptop and tablet.

### Usability rules (users are accountants, not developers)

- Every clickable element shows a pointer cursor (global rule in `index.css`); disabled shows `not-allowed`. All interactive elements have clear hover and keyboard focus states.
- Colors have one fixed meaning, never mixed: blue = main / safe action, red = destructive or leaving (delete, logout), green = success, amber = warning, gray/slate = neutral or cancel, sky / violet = مدين / دائن only, purple = CONVERTED only. Never red for a normal action or blue for a destructive one.
- Every destructive or session-ending action (delete, logout, discarding unsaved changes) asks with `ConfirmDialog`; the confirm button is red and names the action ("حذف الفرع", "تسجيل الخروج"), never "تأكيد" / "نعم".
- Icon-only buttons are `size="icon"` and have an Arabic `title` and `aria-label` (`title="تعديل"`). Buttons use clear verbs ("حفظ", "إضافة صنف", "حذف"). Modals close only with X / إلغاء / Escape, never the backdrop.
- Numbers and dates use Western digits (123); typed dates are DD/MM/YYYY (`DateInput`).
- **Tables fit the screen** without sideways scrolling at 1366×768 and 1280×720 (sidebar open): ~7 columns at most. Secondary info is stacked with `StackedCell` (code / barcode, name / category, username / email, date / "time · بواسطة user", type / document or reason, quantity / "× cost = total"); long free text wraps (`block max-w-* whitespace-normal`). Never below `text-sm` (the gray second line is `text-xs`). Check every new table page at both sizes.
- **Balances (debit / credit)**: standard labels, always in full (never a tooltip or a bare minus). Tables (`BalanceCell`, the colors live only there): the amount **without its sign** (`text-sm font-semibold`) + a solid badge "مدين" (sky `bg-sky-600 text-white`) or "دائن" (violet `bg-violet-600 text-white`), `rounded-full px-2.5 py-0.5 text-sm font-bold`, no border, + a gray meaning line ("على العميل لنا"); a direction, not good or bad: never red / green; 0 → "0.00" without a badge. Forms (`BalancePreview`): a gray hint on how to type the sign + a **live preview** ("سيتم تسجيله: 250.50 دائن — للعميل علينا"; nothing for empty / 0 / invalid). The sign logic lives only in `getBalanceSide(value, party)` (`utils/labels.js`): customer + = مدين "على العميل لنا", − = دائن "للعميل علينا" · supplier + = دائن "علينا للمورد", − = مدين "لنا عند المورد" · account (`getBalanceSide(value, "account", type)`): ASSET / EXPENSE + = مدين, the others + = دائن.
- Every action gives visible feedback: loading while waiting, a success message after, an Arabic error if it fails.

---

## 9. Working rules for Claude Code

- Change only the files the task needs. Never rewrite or "clean up" unrelated pages.
- Do not install packages without asking first (explain why it is needed).
- Not allowed without explicit permission: Redux / Zustand / React Query / form libraries / TypeScript / CSS files per page / new architecture patterns.
- No new axios instances, no manual Authorization headers, no `localStorage` outside `session.js` (the session) and `utils/fontSize.js` (the device's font size).
- Unclear API behavior → ask. Missing endpoint → say so and suggest what the backend should add.
- Keep comments short and useful; write code a junior React developer can follow.
- **Windows is case-insensitive**: no two files in one folder whose names differ only by case, and no plain `x.js` next to a lazy-loaded `X.jsx` (`import(".../VoucherForm")` would load `voucherForm.js` → `voucherFormHelpers.js`).
- Files are UTF-8 without BOM with LF line endings. A script that edits files (Python / Node) must write them that way (Python: `open(path, 'w', encoding='utf-8', newline='\n')`).
- **Git and GitHub only on request.** Ahmed owns the repo. READ-ONLY git commands are allowed to review your own changes: `git status`, `git diff`, `git log`, `git show`. Anything that changes the repo or the remote (`git add`, `commit`, `push`, `pull`, `checkout`, `reset`, `stash`, `restore`, `branch`, `merge`, `rebase`, `tag`, `gh ...`, …) stays forbidden unless Ahmed explicitly asks for it in the current message/prompt. By default: finish the task, then suggest a commit message — Ahmed tests, commits and pushes himself.
- **Docker only on request.** Do not run `docker` commands unless Ahmed explicitly asks. If the API seems down (network error on `localhost:3000`), tell Ahmed instead.

**Definition of done** (check before saying a task is finished):
- [ ] `npm run build` passes (no errors, no chunk-size warning) and `npm run lint` passes; tests per §10 (TEMPORARY rule).
- [ ] Loading, error (with retry), empty and data states all work.
- [ ] Request bodies contain only documented fields; `code` is read-only.
- [ ] No English text visible in the UI; layout looks right in RTL.
- [ ] Route + Sidebar link added (for new pages); no unrelated files changed.
- [ ] Short summary of what changed and anything that needs backend clarification.

---

## 10. Testing

> **⚠️ TEMPORARY testing rule** — active until the first version is delivered to the client; then this block is
> REMOVED and the normal rules below apply again (the client is in a hurry; full runs cost too much):
> - Every task: `npm run build` + `npm run lint` must pass. No full `npm run test:e2e` run and no new e2e tests by default.
> - Write / run a spec ONLY where there is real risk: stock moving, money / totals math, state machines, tricky
>   validation, a bug fix that needs proof. Then run only those tests (`npx playwright test e2e/<x>.spec.js -g "<name>" --no-deps`),
>   never the whole suite.
> - A quick headless Playwright screenshot only when a layout is at risk (never Claude in Chrome).
> - Existing tests stay; a change that obviously breaks an existing spec updates it and runs it.
> - ONE comprehensive test task at the END of each week: write the missing e2e for the week's pages, run the full
>   suite with the leftover check, fix.
> - The report says which tests ran (or "build + lint only") and why.

- (normal rules — paused while the TEMPORARY rule is active) A task is NOT done until build, lint and `npm run test:e2e` pass; never weaken, skip or delete a test to make it pass. Every new page gets an e2e file: loads with no console errors, the main happy path (e.g. list → add → edit → delete with confirmation), the Arabic error / empty states. Every bug fix gets a regression test that fails before the fix.
- Tests fail on any console error or page error from the app. One expected error at one moment: `allowConsoleErrorOnce(page, /pattern/)` (removes exactly ONE matching error; `filterConsoleErrors` is unit-checked in `console-errors.spec.js`). `test.use({ allowedConsoleErrors: [/status of (400|404)/] })`: ONE regex (an array of two is read as `[value, options]`).
- Plain functions (`utils/`) may get Node-only unit checks (`errors`, `dates`, `document-totals`, `document-helpers` specs: `test` from `@playwright/test`, no page). Shared components and hooks are tested through real pages, never a test-only route (`DateInput`: the Employees form; the DataTable fade: the movements page). Time zones: `test.use({ timezoneId: "Africa/Cairo" })`.
- Mocked "first call fails": dev StrictMode loads twice on the first render, so fail until the retry is clicked (a flag), never "only the 1st call".
- **Sales documents that can't be deleted** (POSTED / CANCELLED) use the PERMANENT customer from `getE2eCustomer()` (`e2e/helpers.js`, "عميل الاختبارات الآلية"), never a tagged one: the backend never deletes a customer that has sales invoices (any status). It is never deleted by a cleanup; the sales returns spec reuses it. Same for **every POSTED / CANCELLED purchase invoice or return**: the PERMANENT supplier `getE2eSupplier()` ("مورد الاختبارات الآلية"; Week 4: a supplier with any PI / PR can't be deleted). A list filtered by a permanent party shows only the test's own documents (`showOnlyOwnDocuments(page, path, tagText())`); API lookups by `supplierId` keep only notes with the tag.
- **Cleanups (Week 4 delete rules)**: `deleteByTag` THROWS on a refused delete (code + message). `deleteProductsByTag` clears a test product's stock first (a product with stock can't be deleted); a tagged customer / supplier with an opening balance goes back to 0 first (`deletePartiesByTag`: a balance ≠ 0 blocks the delete).
- **The database is NOT empty** (demo data + EGP, the default currency): tests never modify or delete demo records or EGP; they create their own tagged records and clean up ONLY those. Never assume an empty list or "the only branch / warehouse": empty states, "auto-select the single warehouse" etc. use mocked answers (`page.route`). Stock movements are never deleted (backend rule): tests that add stock leave movements on soft-deleted test products.
- **Leftover check** (`e2e/global-setup.js`): snapshots every list (+ every warehouse's stock, every product's units, every item card: movement count + last balance; paginated lists page by page, pageSize 100) before the run and fails it if a record was left behind, or an existing one deleted or modified (`updatedAt` / `lastLoginDate` / `isExpired` ignored). It also requires `GET /accounts/integrity` ok (every test post / cancel writes journal entries). Week 4 lists: `/receipt-vouchers`, `/payment-vouchers`, `/journal-entries` (all pages, ~1.3 s) and `/accounts?flat=true` (`balance` ignored for that list only); Week 5: `/roles` (`usersCount` ignored; test roles carry the run tag: a deleted role's name is never free again). Manual entries / vouchers: dated 2001, the tag in the description / notes, whatever is posted is cancelled (net 0, also on the permanent customer / supplier), afterEach cancels POSTED / deletes DRAFT by `?search=`; an EXISTING branch read only, cash acc-1101.
- **Mocked writes (Week 4)**: account adds / edits / deletes (`chart-of-accounts.spec.js`: codes are never reused, ≤ 99 per parent) and a branch's cash box (`branches.spec.js`) are ALWAYS mocked (`page.route` on POST / PATCH / DELETE, the GETs stay real): a test never creates / deletes an account or changes a real branch's `cashAccountId`. Read-only report specs (`statements`, `trial-balance`, `integrity-check`) compare the screen with the page's OWN answer (`waitForResponse`): other specs post at the same moment. Cross-page specs loop over `WEEK4_PAGES` (`helpers.js`).
- **Week 5 real-API specs** (`roles-real`, `session-real`, `audit-real`; helpers in `e2e/session-helpers.js`): test users are created by API with the run tag in the username (a deleted username is never free again) and deleted by id in `afterEach`; they log in through the LOGIN PAGE. The expected Sidebar = `NAV_LINKS` (the Sidebar's links in order: keep it in sync with `NAV_GROUPS`) filtered by `canOpenPage` (imported from `src/routes/pagePermissions.js`) with the role's keys from `GET /roles/:id`. Settings PATCH and the import stay MOCKED (they change company data / write stock). Audit lines are not snapshotted (append only, by design). Cross-page specs loop over `WEEK4_PAGES` + `WEEK5_PAGES` (`helpers.js`).
- **Allowed leftovers** (the backend never lets anyone delete them): a NEW quotation CONVERTED, a NEW invoice / return POSTED or CANCELLED (purchase + sales invoices), each with `"e2e-"` in its notes; a NEW voucher POSTED / CANCELLED with `"e2e-"` in its notes or reference; a NEW journal entry that is automatic (sourceType ≠ MANUAL), a reversal, or MANUAL POSTED / CANCELLED with `"e2e-"` in its description (a MANUAL DRAFT is a leftover); ONE new customer named `E2E_CUSTOMER_NAME` and ONE new supplier named `E2E_SUPPLIER_NAME` (their first run only). Every test document's notes contain `e2e-<tag>` (found with `?search=`; returns have none: `?supplierId=` / `?invoice=` + the tag in the notes). DRAFTs (also a conversion's invoice) ARE deleted; what a test posts it cancels (returns before their invoice: a POSTED return blocks the invoice cancel). Invoice tests post ONLY into their own warehouses with their own products (demo item cards never change), in the default currency; a throwaway currency only on DRAFTs (a posted invoice locks its currency).
- Those documents are **dated 2001** (`TEST_DOC_DATE` "2001-01-15", other dates with `addDays`, typed with `typedDate`): own numbers (PI-2001-…) at the END of the lists. API setups send it; UI tests type it (also in the convert modal) after checking the "today" default. Deletable drafts may keep today. "منتهي" = validUntil before TODAY; a quotation that must NOT be expired needs a validUntil after today.
- `currencies.spec.js` runs FIRST, alone (project `currencies`, the others depend on it): it makes a test currency the default for a few seconds. `workers: 4` (more → `ERR_INSUFFICIENT_RESOURCES`). Tests that need the backend skip with a clear message when the API is down — tell Ahmed. Never change `../backend` or its data beyond what a test needs through the API.
- The final report lists: tests run, passed, skipped (and why), and any console warnings seen.

---

## 11. Progress

| Week | Backend docs | Frontend pages | Status |
| --- | --- | --- | --- |
| 0 | — | Foundation (core, UI kit, layout, login) | ✅ |
| 1 | `doc/week1/` | Branches, Inventories, Categories, Item Units, Customers, Suppliers, Products, Product Stock, Employees, Users | ✅ |
| 2 | `doc/week2/` | Week 1 changes, Currencies, Product units, Stock movements + Item card, Purchase quotations / invoices / returns; closing refactor (shared document pieces, lazy pages) | ✅ |
| 3 | `doc/week3/` | Old screens + movement types, Sales quotations / invoices / returns, Stock transfers, Stock counts; week-end test (403 tests green) + closing review | ✅ |
| 4 | `doc/week4/` | Old screens (branch cash box, balances, delete rules, credit limit, payment labels), Chart of accounts, Journal entries (+ "عرض القيد", manual form), Receipt / payment vouchers, Statements, Trial balance, Integrity check; week-end test (445 green) + closing review (prompts 31–40) | ✅ |
| 5 | `doc/week5/` | Foundation: session user + permissions, GET /auth/me on load, page → permission map, 401 / 403, change password (prompt 41); Users on roles, Roles, Audit log (prompt 42); buttons / links by permission + "السجل" on every record (prompt 43); branch scope on the old screens (prompt 44); hidden cost (prompt 45); company settings, default tax, barcode scan box + 409, 413 (prompt 46); import from Excel, ETA fields, branch delete refusal (prompt 47); week-end test: real-API roles / session / audit specs (539 green, prompt 48) | 🔄 |

Update this table when a page is finished.
