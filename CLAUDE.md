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

Backend (Ahmed runs it, from `../backend`): `docker compose up -d` → API on `http://localhost:3000`, the ONLY backend (no production server yet). Default local login: `admin` / `admin123` (SUPERADMIN).

**Demo data** (`scripts/seed-demo.mjs`, see its header): branches, warehouses, products + opening stock, customers, suppliers, employees, USD / EUR, product units (كرتونة / دستة / شوال on 8 STOCK products), 4 users (password `Demo@123`) and documents found by their notes:
- 6 quotations "عرض تجريبي N — …": DRAFT, SENT, SENT expired, ACCEPTED, REJECTED, CONVERTED (→ one demo DRAFT invoice);
- 5 invoices "فاتورة تجريبية N — …": POSTED آجل partly paid, POSTED نقدي, POSTED آجل in USD @ 50.5, CANCELLED, DRAFT with expiry dates + batches (posting moves demo stock, never the 4 LOW products);
- 4 returns "مرتجع تجريبي N — …": POSTED linked to invoice 1, DRAFT linked to invoice 2, CANCELLED linked to invoice 1, POSTED not linked (never the USD invoice / the LOW products);
- 6 sales quotations "عرض بيع تجريبي N — …" (Week 3, demo customers): DRAFT, SENT, SENT expired, ACCEPTED, REJECTED, CONVERTED (→ one demo DRAFT sales invoice, نقدي, dated today; never posted, so no stock moves; never the LOW products);
- 4 sales invoices "فاتورة بيع تجريبية N — …" (Week 3, after the purchase returns): POSTED آجل partly paid (5 % + 14 % tax), POSTED نقدي (+ a SERVICE line), CANCELLED, DRAFT (today); price = wholesale × the unit factor, default currency; posting takes a few cartons out of demo warehouses that have them (never the LOW products);
- 3 sales returns "مرتجع بيع تجريبي N — …" (Week 3, after the sales invoices, found by paging the list + notes): POSTED from sales invoice 1, DRAFT from sales invoice 2, CANCELLED from sales invoice 1 (1 carton / box each; reason = a chip text).
- 3 stock transfers "تحويل تجريبي N — …" (Week 3, after the sales returns, found by `?search=` + notes): POSTED العبور (Cairo) → سموحة (Alexandria), DRAFT العبور → مدينة نصر, CANCELLED برج العرب → المنصورة (small quantities the source has, never the LOW products).
- 2 stock counts "جرد تجريبي N — …" (Week 3, after the transfers, found by paging the list + notes: no search): POSTED برج العرب (3 lines counted: −2 عجز, +1 زيادة, 1 مطابق, the rest uncounted), DRAFT المنصورة (2 lines counted + saved); counted = the line's systemQuantity + offset; never the LOW products.
- 2 accounts (Week 4, after the counts, found by name + parentId in `GET /accounts?flat=true`): "بنك مصر" (خزنة / بنك) under acc-1102 البنك, "إيجار" under acc-52 مصروفات التشغيل (a refused parent → "skipped").
- 1 manual journal entry (Week 4, after the accounts, found by `?sourceType=MANUAL&search=` + the exact description): "رأس المال — إيداع في الخزنة", POSTED, acc-1101 debit 100,000 / acc-3101 credit 100,000, dated one day before the earliest demo document (a DRAFT left half way is posted).
- 3 vouchers (Week 4, after the capital, found by `?search=` + the exact `reference`), all POSTED, branch "فرع القاهرة - مدينة نصر", cash = its cash box (else acc-1101), dated 1–2 days ago: "DEMO-RV-1" 1,000 from the first demo customer with a debit balance ≥ 1,000 · "DEMO-PV-1" 1,000 to the first demo supplier with a credit balance ≥ 1,000 · "DEMO-PV-2" 250 on acc-5201 notes "كهرباء" (no such party → "skipped").

Idempotent: it only creates what is missing (looked up by name / code / national ID / username / product + unit / notes; returns + counts: every page of the list, no search), never edits or deletes, never touches EGP or `admin`; a document left half way is moved on with its own actions (status / convert / post / cancel; a count with nothing counted is counted).

---

## 3. API docs = the source of truth

`../backend/` (Mazen's repo) holds `doc/week1/` (`00-overview.txt` = general rules + error shapes, valid in every week; `<module>.txt` = exact endpoints and bodies), `doc/week2/` (`00-overview.txt`; `week2flow.txt` = the WHOLE Week 2 flow, the Week 2 source of truth; module files) and `doc/week3/ … week6/`. This repo is `../frontend/` (GitHub: dr-bahr-erp).

### ⛔ The backend folder is off-limits

- You may **READ** `../backend/` (docs and code) to understand the API. That is all.
- **Never** create, edit, move or delete any file inside `../backend/` — not even a typo fix, a comment, a doc note or a `.env` file. This applies to every tool: file edits, shell commands (`sed`, `echo >`, `rm`, `mv`, ...), and git commands run inside it.
- If something in the backend looks wrong or is missing, **stop and report it to Ahmed** (what, where, and a suggested fix). Never work around a backend bug by changing backend code.

Before building or changing a page, read `doc/weekN/00-overview.txt`, then the week's flow file (Week 2: `week2flow.txt`, Week 3: `week3flow.txt`, all of it), then the module file(s). When two docs disagree, the flow file wins (it was checked against the code) — mention the conflict to Ahmed. Week 3 also has `doc/FRONTEND_WEEK3_READ_FIRST.txt` (what is new / changed; its PART 0 = changes to old screens, done — see §6). Week 4: `doc/FRONTEND_WEEK4_READ_FIRST.txt` (PART 0 = entries 0.1–0.11, old screens, done — see §6) + `doc/week4/week4flow.txt` (the Week 4 source of truth) + `CHANGES_TO_PREVIOUS_WEEKS.txt`. Mentions of older `FRONTEND_WEEK1` / `2` files are ignored.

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
7. Only SUPERADMIN can call the API for now (others get 403).
8. Enum fields (e.g. product `itemType`: `STOCK` / `SERVICE`) are **sent and compared as the English value** and **displayed with the Arabic label** from the docs.
9. Every error body is `{ statusCode, message, error, code, field }`. `code` is stable; `message` may change. Translate errors with `code` + `field`, never by parsing `message`. Exception: the "in use" delete messages (BAD_REQUEST, field null) of item units / currencies / customers / suppliers are stable (Mazen, 2026-11-29; Week 4: customer "voucher", supplier "purchase invoice" / "purchase return" / "voucher"): those four pages may read `message` (includes), nothing else.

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

1. 25 default accounts with FIXED ids (`acc-1101` = الخزنة الرئيسية; a branch's `cashAccountId` null = acc-1101).
2. The SERVER writes every automatic journal entry (post / cancel of PI PR SI SR ST SC, vouchers, product-inventory, opening balances): the frontend never sends one.
3. Balances, statements and the trial balance are server-computed strings with 2 decimals: never computed in the frontend; `refresh()` after a post / cancel so they follow.
4. A voucher is NOT linked to an invoice (decision 9): an invoice keeps paid / remaining "at posting" ("المدفوع مع الفاتورة" / "المتبقي وقت الترحيل"); the current debt = the party's `balance`.
5. مدين / دائن always through `BalanceCell` / `getBalanceSide`. Vouchers are in the base currency only.

---

## 4. Folder structure

```text
e2e/                     # Playwright tests (§10): helpers.js, global-setup.js (leftover check), <name>.spec.js
scripts/seed-demo.mjs    # demo data (§2)
src/
├── main.jsx · App.jsx · index.css (Tailwind + @theme tokens) · assets/ (global only)
├── services/            # api.js = the ONLY axios instance (baseURL, token, 401) · session.js = token + user (localStorage)
├── routes/              # AppRoutes.jsx (all routes, lazy pages, §6) · RouteError · ProtectedRoute · PublicOnlyRoute
│                        #   · RoleRoute ("ليس لديك صلاحية") · rolePages.js (ROLE_PAGES + canAccess)
├── components/
│   ├── layout/          # MainLayout (Suspense around the page) · Sidebar · Header (+ FontSizeMenu) · PageHeader
│   ├── ui/              # shared UI kit (§7)
│   └── documents/       # shared document pieces (§7) — never call the API
├── hooks/               # useLoadData · usePaginatedData · useAutoHideMessage · useRouteMessage · useDebouncedCallback
│                        #   · useUnsavedChanges · useDateRangeFilter · useProductUnits (§5)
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
│   ├── errors.js             # getErrorMessage (Arabic), getLineError, isNotFoundError
│   ├── format.js             # formatNumber, formatMoney, formatMoney4, formatDate, formatDay, formatDateTime, ...
│   ├── search.js             # normalizeSearchText, matchesAllWords (Arabic-aware client search: SearchSelect, ChartOfAccounts)
│   └── fontSize.js · labels.js (enums + Arabic labels, getBalanceSide) · money.js (validateMoney, toMoneyNumber)
└── pages/               # one folder per page (§5): Branches = reference CRUD page, StockMovements = first paginated
                         #   list, ItemCard, PurchaseQuotations = reference DOCUMENT page, PurchaseInvoices, PurchaseReturns,
                         #   SalesQuotations, SalesInvoices, SalesReturns, StockTransfers, StockCounts (list + modal + sheet),
                         #   ChartOfAccounts (tree table + modal), JournalEntries (list + details + manual form),
                         #   Vouchers (receipt + payment: ONE component, two screens), Statements (كشوف الحساب: ONE
                         #   component, three routes), TrialBalance, IntegrityCheck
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

- **Routes** inside the RoleRoute group, lazy: `/x`, `/x/new` (`key="new"`), `/x/:id`, `/x/:id/edit` (`key="edit"`). The Sidebar link is active on the sub-pages by itself.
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

**Chart of accounts — `pages/ChartOfAccounts`** (accounts.txt, week4flow §11.1): `/accounts`, Sidebar group "الحسابات".
- ONE loader (`GET /accounts` tree + `GET /branch`: a branch's `cashAccountId ?? "acc-1101"` = "خزنة فرع"). `accountTree.js` (plain) turns the tree + a Set of COLLAPSED ids (empty = all open) + the search (`matchesAllWords` on "<code> <name>": matches + their ancestors; a matched group shows its whole branch) into rows with a depth; `AccountsTreeTable` indents them (rem), chevron on groups, neutral badges رئيسي / خزنة / بنك / حساب نظام / خزنة فرع.
- Row actions stay visible, DISABLED with the reason as the tooltip (a system account, a branch cash box, a group can't be deleted); the server's 400 still covers "has entries".
- `AccountFormModal` (add + edit): from a row the parent is fixed; from the header a SearchSelect of `?flat=true` without system accounts / branch cash boxes. Body `{ name, parentId, isCash }`; PATCH only the changed `name` / `isCash`. Error texts live in the page (one code + field has several meanings).
- Balance: `<BalanceCell party="account" accountType={type} />` (no meaning line).

**Journal entries — `pages/JournalEntries`** (journal-entries.txt, week4flow §6.1 / 6.2 / 7): `/journal-entries` (list, "قيد يدوي جديد") + `/journal-entries/:id` (details) + `/new` · `/:id/edit` (the manual form).
- List: search (code / البيان), المصدر (`JOURNAL_SOURCES`), الحالة, الحساب (`?flat=true&leafOnly=true`), dates (plain days). `?sourceType=&sourceCode=` (from a document) = a removable chip "قيود المستند …"; another المصدر drops the document filter.
- Details: an AUTOMATIC entry (sourceType ≠ MANUAL) is read only (gray note "ألغِ المستند نفسه"). MANUAL buttons (`entryActions.js`): DRAFT تعديل · ترحيل · حذف; POSTED and not `isReversal` "إلغاء القيد" (a reversing entry; `cancelLabel: "رجوع"`). Links "عكس قيد" (reversalOf) / "القيد العكسي" (reversedBy). Lines: مدين / دائن with 0 shown EMPTY + a "الإجمالي" row (the server's totals). A post line error: `lines.N` = the N-th saved line; `getErrorMessage(err, { lineLabel: "السطر" })`; a whole-line field "lines.N" → `{ lineIndex, field: null }`.
- Manual form (`JournalEntryForm` loads; `components/EntryEditor` + `EntryHeaderFields` / `EntryLinesEditor` / `EntryTotalsBar`; plain `entryForm.js`: start values, dirty, totals, validation, error maps): تاريخ القيد* · البيان* (≤ 500) · الفرع (optional: left out on create, `null` on edit). Lines = its OWN editor (not LinesTable): الحساب (leaf accounts without acc-1104) + "العميل"* under acc-1103 / "المورد"* under acc-2101 (another account clears it) · البيان (≤ 250) · مدين / دائن (2 decimals; a typed non-zero amount clears the other side). Starts with 2 rows; a row with no account / amount / البيان is ignored; `lines.N` = the N-th SENT row. Live totals in integer CENTS (green متوازن / amber "الفرق …"); < 2 rows or unbalanced → an alert above the save bar, nothing sent. Body (`toEntryBody` in `journalEntriesApi.js`: `createEntry(form)` / `updateEntry(id, form)`): one side per line (> 0), customerId / supplierId only on 1103 / 2101; PATCH sends everything (the lines REPLACE). Save = DRAFT → details; edit only MANUAL + DRAFT.
- "عرض القيد" on the PI / PR / SI / SR / ST / SC details = `DocumentEntriesButton` → the filtered list (a stock count without differences has no entry).

**Receipt / payment vouchers — `pages/Vouchers`** (vouchers.txt, week4flow W4-7 … W4-12, §6.3): ONE component for two screens.
- `voucherTypes.js` = the config per type (RECEIPT → `/receipt-vouchers`, RV, "سند قبض", party CUSTOMER · PAYMENT → `/payment-vouchers`, PV, "سند صرف", party SUPPLIER; texts, `partySign`, the `?source=` notes). Every view gets `type` from its route (keyed by type); every API function takes the config. Plain helpers: `voucherFormHelpers.js` (NOT `voucherForm.js`: on Windows the lazy `import(".../VoucherForm")` would load it).
- List: search (code / reference / notes), الحالة, نوع الطرف, الخزنة / البنك, dates; DRAFT rows: تعديل + حذف (confirm). Details: `VoucherInfo` (+ "رصيد العميل / المورد الآن", "القيد" link) + DRAFT تعديل · ترحيل · حذف / POSTED "إلغاء سند …" (`cancelLabel: "رجوع"`) + `DocumentEntriesButton` RV / PV.
- Form: الخزنة / البنك (`GET /accounts/cash`) FOLLOWS the branch (`cashAccountId ?? acc-1101`, gray "خزنة الفرع") until picked by hand; نوع الطرف = `RadioCards` (3 columns) — a change clears the party; ACCOUNT list = leaves without 1103 / 2101 / 1104 / the chosen cash box (a cash box equal to the chosen account clears it). `PartyBalancePreview`: current balance → after (integer cents, by `partySign`). Prefill on /new only: `?customer=` / `?supplier=` (ids not in the list ignored) + `?source=<code>` → notes "تحصيل / سداد فاتورة …"; NEVER the amount (decision 9).
- Body: date, branch, cash, partyType, ONLY the one party id, amount (number); create: reference / notes only when typed; PATCH: everything, emptied reference / notes = `null`; never `voucherType` or the other party ids. Error texts are page-local (`getVoucherErrorMessage`).
- Links in: sales invoice POSTED + remaining > 0 "تحصيل" · purchase invoice "سداد" · Customers row "سند قبض" · Suppliers row "سند صرف".

**Statements (كشوف الحساب) — `pages/Statements`** (statements.txt §1–3, week4flow W4-19 … W4-21): ONE `Statement`
component, three routes keyed by kind (`statementKinds.js`): `/customers/:id/statement` · `/suppliers/:id/statement` ·
`/accounts/:id/ledger` (+ the الفرع filter); no Sidebar link (the parent list stays active).
- EVERY number is the server's (opening / lines / totals / closing), never summed. Filters من / إلى (plain days, none =
  everything) + الفرع: a change keeps the last statement on screen (dimmed), no full spinner. 404 → "<العميل> غير موجود
  أو محذوف"; a ledger 404 with a branch = maybe the BRANCH: loaded again without it + "الفرع المختار لم يعد موجودًا".
- Header: name + code, credit limit (0 = "بدون حد") / account type (+ the group note), the balance (closing; "الرصيد في
  نهاية الفترة" with dates) + "رصيد أول المدة" with a من. Table (`dense`): التاريخ · رقم القيد (→ entry) · المستند
  (`SourceDocumentLink`, MANUAL "قيد يدوي") · البيان (group: "حساب <code>") · مدين / دائن (0 = empty) · الرصيد
  (`showMeaning={false}`); a "رصيد أول المدة" row ONLY with a من تاريخ; a "الإجمالي" row.
- Links in: "كشف حساب" (FileText) on the customers / suppliers / accounts rows (every account, groups too); the voucher
  party + cash box; "كشف الحساب" next to the invoices' party balance; a journal line's account name.

**Trial balance + integrity check — `pages/TrialBalance`, `pages/IntegrityCheck`** (statements.txt §4–5, week4flow
W4-22 / W4-24): read only, server numbers only, Sidebar "الحسابات" (last two).
- `/trial-balance`: `GET /accounts/trial-balance` (`dateTo` only when set, `includeZero` only when true). Filters حتى
  تاريخ (the typed value kept apart from the applied one: a half-typed date sends nothing) + "إظهار الحسابات بدون
  حركة"; a change dims the last table (like the statements). Alert balanced (green, the two balance totals) / not
  (red + "فتح فحص السلامة"). `TrialBalanceTable`: الحساب (→ its ledger, type under it) + 4 amounts (0 = empty) +
  "الإجمالي" (the server's totals).
- `/integrity-check`: `GET /accounts/integrity`; "إعادة الفحص" = `reload()` with the last result dimmed. A banner + one
  `CheckCard` per check in the server's order (texts in `integrityChecks.js`; an unknown name → its name + the badge).
  Problem lists scroll inside the card (`max-h-96`); a document problem's English `problem` text is shown as a small
  ltr technical detail, never parsed. INVENTORY_VALUE shows only the warehouses with a difference (the server's string
  ≠ zero, largest first; none → "كل المخازن مطابقة ✓") + "عرض كل المخازن (N)" (all, in a `max-h-96` box); the
  "الإجمالي" row always.

### Adding a new page — checklist

1. Read the module doc(s) in `../backend/doc/`.
2. Create `pages/<Name>/<Name>.jsx` and `pages/<Name>/<name>Api.js`.
3. Add the route (lazy) inside the `RoleRoute` group in `routes/AppRoutes.jsx` (SUPERADMIN sees it automatically; other roles: `routes/rolePages.js`).
4. Add the Arabic link to the right group in `NAV_GROUPS` (`components/layout/Sidebar.jsx`).
5. Build the UI with `components/ui/` (+ `components/documents/` for a document).
6. e2e per the TEMPORARY rule (§10): `e2e/<page>.spec.js` only where there is real risk.
7. Run `npm run build` + `npm run lint`. Do not touch unrelated pages.

---

## 6. Core infrastructure (built once — reuse it)

**`services/api.js` + environment**
- `baseURL` = `import.meta.env.VITE_API_URL` — never hard-code a URL. The request interceptor adds `Authorization: Bearer <token>` (`session.js`); a **401** (except the login request) → `clearSession()` + `/login`. Pages and API files never read the token or set headers.
- `.env.local` (git-ignored, per developer) → `VITE_API_URL=http://localhost:3000`; `.env.example` (committed) = the template with safe values. There is **no deployed backend**: use the local Docker backend only; the Railway URL in the backend docs is dead. A future production URL goes in the hosting dashboard (e.g. Vercel), never in a committed file. Restart `npm run dev` after changing env vars. Everything `VITE_` ends up in the bundle → never secrets.

**Routes (`routes/AppRoutes.jsx`)**: a data router (`createBrowserRouter` + `RouterProvider`), needed by `useBlocker`. **Pages are lazy** (`lazy(() => import(...))`, one file each in the build); `MainLayout` wraps `<Outlet />` in `<Suspense fallback={<LoadingState />}>`: a deep link shows Sidebar + Header + LoadingState, a link click keeps the current page until the next is ready, a failed download shows RouteError inside the layout. Login, Home, NotFound, the layout and the guards stay in the main file. Never raise `chunkSizeWarningLimit`.

**Auth**
- Login: `POST /auth/login` `{ username, password }` → `data = { access_token, user: { id, username, role } }`. `session.js`: `saveSession(token, user)`, `getToken()`, `getUser()`, `clearSession()`, `isLoggedIn()`.
- `/login` is public and outside `MainLayout`; all other pages are behind `ProtectedRoute`. Logout lives in the Header only (`clearSession()` → `/login`). `/auth/signup` is TEMPORARY on the backend — never build a signup screen.
- Access checks (logged in / out / role) live inside the guard components (`ProtectedRoute`, `PublicOnlyRoute`, `RoleRoute`) so they run on every render — never inline in `AppRoutes` JSX (stale value → redirect loops).

**Roles (`routes/rolePages.js`)**: `ROLE_PAGES = { SUPERADMIN: ["*"], ADMIN: [], ACCOUNTANT: [], SALES: [], USER: [] }` + `canAccess(role, path)`; `/` is always allowed. The Sidebar shows only allowed links (empty groups hidden); a non-allowed page by URL → "ليس لديك صلاحية لعرض هذه الصفحة" (`RoleRoute` → `pages/NoPermission`) + a link home. Until Week 5 only SUPERADMIN can use the API; **opening pages per role = edit `ROLE_PAGES` only** (e.g. `ACCOUNTANT: ["/customers", "/suppliers"]`). No role checks anywhere else; do not invent permissions.

**Postponed (the backend does it at the end — the frontend keeps blocking)**: a user deleting their own account or changing their own role (Users page: disabled + note); deleting or demoting the LAST SUPERADMIN; deleted users keep their `employeeId` / `email` (409 `BELONGS_TO_DELETED`: `employeeId` → "هذا الموظف مرتبط بمستخدم محذوف", `email` → "هذا البريد مرتبط بمستخدم محذوف", other fields → the generic message).

**Old screens changed by Week 2 (week2flow §12) and Week 3 (FRONTEND_WEEK3_READ_FIRST PART 0)**
- ProductStock: edit = **"تسوية الرصيد"** (`SlidersHorizontal`): required "سبب التسوية" (max 250) with chips جرد / تالف / خطأ في الإدخال; only the changed quantity / cost + `reason` sent; حفظ disabled while nothing changed; `costPrice` = "متوسط التكلفة"; SERVICE stays hidden in "add".
- Products: edit loads `GET /products/:id`; non-empty `units` → the primary unit is read-only ("لا يمكن تغيير الوحدة الأساسية بعد استخدام الصنف (له حركات مخزن أو وحدات)"; stock movements are covered by the backend's 400). Row action "الوحدات" (`Boxes`, disabled for SERVICE) → `ProductUnitsModal` ("1 كرتونة = 24 قطعة", the primary unit = the first, read-only row); product-unit API functions live in `productsApi.js`.
- Item Units delete: two messages (الوحدة الأساسية لأصناف / وحدات الأصناف (مثل الكرتونة)), today's text as the fallback.
- Customers delete: used by sales invoices → "لا يمكن حذف العميل لأن عليه فواتير بيع".
- Currencies delete: purchase vs sales invoices told apart by `message` ("... فواتير شراء" stays the fallback).
- Deleting a converted DRAFT purchase invoice puts its quotation back to «مقبول» (it can be converted again): the confirm + the list success message say so.
- The new movement types + "تسوية جرد" (`MovementTypeBadge` `sourceType`; `getMovementReason` hides a count's reason).

**Old screens changed by Week 4 (FRONTEND_WEEK4_READ_FIRST PART 0)**
- Branches: column + EDIT-only Select "خزنة الفرع" (`GET /accounts/cash`, "<code> — <name>"; `cashAccountId` sent only when changed, acc-1101 → null; no list → read only); its errors under the field (texts in `BranchFormModal`).
- Customers / Suppliers: last column "الرصيد" (`BalanceCell` of `balance`); delete messages (in use → `message` includes; field "id" = balance ≠ 0, the sentence built from the row); a locked opening balance (BAD_REQUEST `openingBalance`) under its input.
- Sales invoice details: "رصيد العميل الآن"; a DRAFT over the credit limit (`creditLimit.js`: balance + remaining × rate > limit > 0) → amber `CreditLimitAlert` + ترحيل disabled (the stock reason wins); post `CREDIT_LIMIT_EXCEEDED` → refresh.
- Purchase invoice details: "رصيد المورد الآن"; post BAD_REQUEST `supplierInvoiceNumber` (a POSTED duplicate bill) → message + refresh. Both invoices: POSTED / CANCELLED payment rows "المدفوع مع الفاتورة" / "المتبقي وقت الترحيل".
- Returns: BAD_REQUEST `returnDate` (before the invoice) — the save error under the field, the post error in the action Alert.
- Products delete: BAD_REQUEST `id` = "له رصيد في مخزن"; the confirm says its units are deleted with it.

### Errors — `utils/errors.js`

`getErrorMessage(error, options)` always returns **Arabic**, built from `code` + `field` (codes: the week1 + week2 overviews):
- `ERROR_AR`: one message per `code` (`VALIDATION_FAILED`, `DOES_NOT_EXIST`, `BAD_REQUEST`, `UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`, `ALREADY_EXISTS`, `BELONGS_TO_DELETED`, `INTERNAL_ERROR`, `INVALID_STATUS`, `INSUFFICIENT_STOCK`, `QUANTITY_EXCEEDED`), `{field}` as a placeholder, texts from the backend doc. `FIELD_AR`: the Arabic label per field (unknown → "أحد الحقول", never raw English).
- `CODE_FIELD_AR`: an exact message for a header `"<code>:<field>"` (e.g. `"BAD_REQUEST:primaryItemUnitId"`; `BAD_REQUEST:branchId` (Users) → "فرع المستخدم يجب أن يكون نفس فرع الموظف"). A message that makes sense on one form only stays in that form (`VALIDATION_FAILED` + `reason` in `StockFormModal`: returns have a `reason` too).
- `LINE_CODE_FIELD_AR`: the same for a line field (key without `lines.N.`): `BAD_REQUEST` + `itemUnitId` = "the product's primary unit" on product units but `lines.N.itemUnitId` = "unit not defined for this product" — told apart by the field, never the message. Every text must be true for EVERY case its code can mean (`VALIDATION_FAILED` + `lines.N.quantity` = 0, negative OR > 4 decimals). No dead entries (a percent > 100 comes as VALIDATION_FAILED, never BAD_REQUEST).
- `"lines.N.<field>"` → "البند رقم N+1: …"; `getLineError(error)` → `{ lineIndex, field }` or null. `isNotFoundError(err)` = a 404.
- No response (server down / network) → "تعذر الاتصال بالخادم، تحقق من الاتصال وحاول مرة أخرى". Login `UNAUTHORIZED` (`{ context: "login" }`) → "اسم المستخدم أو كلمة المرور غير صحيحة". Unknown / missing `code` → the `INTERNAL_ERROR` message.
- `DOES_NOT_EXIST` = an id in the body is missing **or deleted** → "<label> غير موجود أو محذوف": a form with dropdowns stays open with the error, clears that choice and calls `onRefreshLists()` (the page's silent `refresh()`), so the item leaves the Select.
- `ALREADY_EXISTS` + `code` → "تعذر إنشاء كود تلقائي، اضغط حفظ مرة أخرى": only a fallback (the server retries random codes, backend 9ac7c70). Currencies (typed code): `CurrencyFormModal`.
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
| `Button` | `primary` / `secondary` / `danger` / `danger-ghost` / `ghost`; `loading`; `to="/x"` = a real link styled as a button; `size`: `md` (default, text) · `sm` (compact text, Pagination) · `icon` (square `p-2`: EVERY icon-only button, with `title` + `aria-label`). The padding comes only from `size`: never `px-*` / `py-*` / `!` in a Button's `className` |
| `Input`, `Select`, `Textarea` | `label`, `required`, `error`, `readOnly` |
| `DateInput` | **every date field** (never `<input type="date">`): DD/MM/YYYY typed with slashes, paste "25/11/2026" / "2026-11-25", calendar button. `onChange(value, { invalid })` with `"YYYY-MM-DD"` (or `""`); while the text is not a real date `value` is `""` and `invalid` true: store both and block saving while `invalid` (`EmployeeFormModal`). Shows "تاريخ غير صحيح" itself |
| `DateRangeInputs` · `ClearFiltersButton` | a list's من / إلى تاريخ (`range` = `useDateRangeFilter`) · "مسح الفلاتر" |
| `RadioCards` | a choice as cards with a hint: `legend`, `name`, `options [{ value, label, hint }]`, `value`, `onChange`, `required`, `error`, `disabled`, `className`, `columnsClassName` (default `sm:grid-cols-2`; 3 options: `sm:grid-cols-3`) |
| `Modal` · `ConfirmDialog` | dialog shell (unsaved-changes check, below) · confirmations, red button that names the action |
| `DataTable` | `columns` (`render(row, index)`, a JSX `label` may wrap) + `rows` + `renderActions(row, index)`; `dense`, `rowClassName`, `actionsLabel`, `rowKey`. Overflow → sideways scroll + a soft RTL-aware fade on the hidden side; the actions column is sticky (no change when it fits) |
| `StackedCell` | main value + a small gray line: `<StackedCell main={row.name} sub={row.category?.name} />` (no `sub` → one line) |
| `SearchInput` · `SearchSelect` | search box · a dropdown you type in: Select props + `options [{ value, label, sub?, keywords? }]`, `onChange(value)`, `emptyLabel` ("كل الموردين"), `missingLabel` ("<name> (محذوف)"), `aria-label` in cells; ignores case / Arabic letter forms / Arabic-Indic digits (`utils/search.js`, also for a page's own client search); ↓ ↑ Enter Escape Tab; drawn in a portal |
| `Alert` · `LoadingState` · `ErrorState` · `EmptyState` | inline messages · the page states (ErrorState has a retry) |
| `BalanceCell` · `BalancePreview` | balance in a table (amount + مدين / دائن badge + meaning; `party="account"` + `accountType`: the side by the type, no meaning; `showMeaning={false}` hides the meaning line (a statement's running balance); `large` = a big amount) · live preview under a balance input |
| `StatusBadge` · `MovementTypeBadge` | document status (`status="POSTED"` → "مُرحّل", `expired` → "منتهي") · movement type (IN green, OUT red, تسوية gray; optional `sourceType`: ADJUSTMENT + "SC" → "تسوية جرد") |
| `SourceDocumentLink` · `ItemCardButton` | a movement's / entry's document number (PI / PR / SI / SR / ST / SC / RV / PV → a link, others plain, none "-") · the "كارت الصنف" icon of a row (`productId`, `warehouseId`, `label`) |
| `Pagination` · `UnsavedChangesDialog` | "إجمالي: N", 20 / 50 / 100, "صفحة X من Y", السابق / التالي · the question of `useUnsavedChanges` (red "تجاهل التغييرات" / "البقاء في الصفحة") |

**`components/documents/`** — presentational, never import the API (the page passes data + callbacks):

| Component | Use |
| --- | --- |
| `LinesTable` | the editable lines: الصنف (SearchSelect: name / code / barcode) · الوحدة (primary first, "كرتونة (12 قطعة)") · الكمية · `priceLabel` · خصم البند (% / مبلغ, `showDiscount`; `showPrice={false}` hides price + discount + الإجمالي: transfers, validated with `validateLines(lines, { requirePrice: false })`) · `extraColumns` · الإجمالي (preview) · delete. `lines`, `onChange`, `products`, `unitsByProduct` + `onLoadUnits`, `errors`, `highlightIndex` (red row, scrolled into view), `disabled`, `showBaseQuantity` ("= 120 قطعة"), `renderLineDetails` (fields UNDER the product), `getLineLinks` ("+ …" links). Built on DataTable. Its own parts: `LineDiscountInput`, `LineNotesInput` (also InvoiceReturnLines) |
| `TotalsBox` | الإجمالي · الخصم · الضريبة · الصافي (money in `<span dir="ltr">`); details = the server's values; `editor` = discount (نسبة / مبلغ) + tax inputs ("معاينة"); `extraRows` (`{ key, label, value, strong?, hint? }` or an input row); `currencyCaption` (default "المبالغ بالعملة الأساسية"); linked return: `preview` + `ratesNote` |
| `DocumentActions` | `[{ key, label, icon, variant, to \| onClick, confirm?, disabled?, title? }]`; `confirm.cancelLabel` (default "إلغاء"); `disabled` + `title` = visible but unusable, reason as tooltip; all disabled while one runs; the page shows errors |
| `DocumentRowActions` | a list row's عرض + تعديل (disabled with `blockedTitle` when not editable) |
| `SectionCard` · `InfoGrid` / `InfoItem` · `AuditInfo` | a titled white card · read-only fields (`wide` = a whole row) · أنشأه / آخر تعديل / رحّله / ألغاه (`feminine` → أنشأها …) |
| `LineDiscountText` · `SaveErrorAlert` · `FormSaveBar` | a saved line's "10%" / amount / "—" · a form's top error (+ "عرض التفاصيل") · the sticky حفظ / إلغاء bar (`saveDisabled`, `blockedTitle`) |
| `BranchWarehouseFields` | الفرع* + المخزن* of a header (the branch's warehouses, "لا توجد مخازن في هذا الفرع", "(محذوف)") |
| `StockHint` | under a product of a line that takes goods OUT (purchase return, sales invoice, transfer): "المتاح في المخزن: 196 قطعة · متوسط التكلفة …" + amber "الكمية أكبر من المتاح في المخزن" (`short`); SERVICE "خدمة — لا تخرج من المخزن". `itemType`, `stock` (a `toStockMap` entry), `stockReady`, `unitName`, `short` |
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

- (normal rule — paused while the TEMPORARY rule is active) A task is NOT done until build, lint and `npm run test:e2e` pass. Never weaken, skip or delete a test to make it pass; fix the real cause.
- (normal rule — paused while the TEMPORARY rule is active) Every new page gets an e2e file: loads with no console errors, the main happy path (e.g. list → add → edit → delete with confirmation), the Arabic error / empty states. Every bug fix gets a regression test that fails before the fix.
- Tests fail on any console error or page error from the app. One expected error at one moment: `allowConsoleErrorOnce(page, /pattern/)` (removes exactly ONE matching error; `filterConsoleErrors` is unit-checked in `console-errors.spec.js`). `test.use({ allowedConsoleErrors: [/status of (400|404)/] })`: ONE regex (an array of two is read as `[value, options]`).
- Plain functions (`utils/`) may get Node-only unit checks (`errors`, `dates`, `document-totals`, `document-helpers` specs: `test` from `@playwright/test`, no page). Shared components and hooks are tested through real pages, never a test-only route (`DateInput`: the Employees form; the DataTable fade: the movements page). Time zones: `test.use({ timezoneId: "Africa/Cairo" })`.
- Mocked "first call fails": dev StrictMode loads twice on the first render, so fail until the retry is clicked (a flag), never "only the 1st call".
- **Sales documents that can't be deleted** (POSTED / CANCELLED) use the PERMANENT customer from `getE2eCustomer()` (`e2e/helpers.js`, "عميل الاختبارات الآلية"), never a tagged one: the backend never deletes a customer that has sales invoices (any status). It is never deleted by a cleanup; the sales returns spec reuses it. Same for **every POSTED / CANCELLED purchase invoice or return**: the PERMANENT supplier `getE2eSupplier()` ("مورد الاختبارات الآلية"; Week 4: a supplier with any PI / PR can't be deleted). A list filtered by a permanent party shows only the test's own documents (`showOnlyOwnDocuments(page, path, tagText())`); API lookups by `supplierId` keep only notes with the tag.
- **Cleanups (Week 4 delete rules)**: `deleteByTag` THROWS on a refused delete (code + message). A test product's stock is cleared before it is deleted (`deleteProductsByTag` / `clearProductStock`: a product with stock can't be deleted); a tagged customer / supplier with an opening balance goes back to 0 first (`deletePartiesByTag`: a balance ≠ 0 blocks the delete).
- **The database is NOT empty** (demo data + EGP, the default currency): tests never modify or delete demo records or EGP; they create their own tagged records and clean up ONLY those. Never assume an empty list or "the only branch / warehouse": empty states, "auto-select the single warehouse" etc. use mocked answers (`page.route`). Stock movements are never deleted (backend rule): tests that add stock leave movements on soft-deleted test products.
- **Leftover check** (`e2e/global-setup.js`): snapshots every list (+ every warehouse's stock, every product's units, every item card: movement count + last balance; paginated lists page by page, pageSize 100) before the run and fails it if a record was left behind, or an existing one deleted or modified (`updatedAt` / `lastLoginDate` / `isExpired` ignored). It also requires `GET /accounts/integrity` ok (every test post / cancel writes journal entries). Week 4 lists: `/receipt-vouchers`, `/payment-vouchers`, `/journal-entries` (all pages, ~1.3 s) and `/accounts?flat=true` (`balance` ignored for that list only). Manual entries / vouchers: dated 2001, the tag in the description / notes, whatever is posted is cancelled (net 0, also on the permanent customer / supplier), afterEach cancels POSTED / deletes DRAFT by `?search=`; an EXISTING branch read only, cash acc-1101.
- **Mocked writes (Week 4)**: account adds / edits / deletes (`chart-of-accounts.spec.js`: codes are never reused, ≤ 99 per parent) and a branch's cash box (`branches.spec.js`) are ALWAYS mocked (`page.route` on POST / PATCH / DELETE, the GETs stay real): a test never creates / deletes an account or changes a real branch's `cashAccountId`. Read-only report specs (`statements`, `trial-balance`, `integrity-check`) compare the screen with the page's OWN answer (`waitForResponse`): other specs post at the same moment. Cross-page specs loop over `WEEK4_PAGES` (`helpers.js`).
- **Allowed leftovers** (the backend never lets anyone delete them): a NEW quotation CONVERTED, a NEW invoice / return POSTED or CANCELLED (purchase + sales invoices), each with `"e2e-"` in its notes; a NEW voucher POSTED / CANCELLED with `"e2e-"` in its notes or reference; a NEW journal entry that is automatic (sourceType ≠ MANUAL), a reversal, or MANUAL POSTED / CANCELLED with `"e2e-"` in its description (a MANUAL DRAFT is a leftover); ONE new customer named `E2E_CUSTOMER_NAME` and ONE new supplier named `E2E_SUPPLIER_NAME` (their first run only). Every test document's notes contain `e2e-<tag>` (found with `?search=`; returns have none: `?supplierId=` / `?invoice=` + the tag in the notes). DRAFTs (also a conversion's invoice) ARE deleted; what a test posts it cancels (returns before their invoice: a POSTED return blocks the invoice cancel). Invoice tests post ONLY into their own warehouses with their own products (demo item cards never change), in the default currency; a throwaway currency only on DRAFTs (a posted invoice locks its currency).
- Those documents are **dated 2001** (`TEST_DOC_DATE` "2001-01-15", other dates with `addDays`, typed with `typedDate`): own numbers (PI-2001-…) at the END of the lists. API setups send it; UI tests type it (also in the convert modal) after checking the "today" default. Deletable drafts may keep today. "منتهي" = validUntil before TODAY; a quotation that must NOT be expired needs a validUntil after today.
- `currencies.spec.js` runs FIRST, alone (project `currencies`, the others depend on it): it makes a test currency the default for a few seconds. `workers: 4` (more → `ERR_INSUFFICIENT_RESOURCES`).
- Tests that need the backend skip with a clear message when the API is down — tell Ahmed. Never change `../backend` or its data beyond what a test needs through the API.
- The final report lists: tests run, passed, skipped (and why), and any console warnings seen.

---

## 11. Progress

| Week | Backend docs | Frontend pages | Status |
| --- | --- | --- | --- |
| 0 | — | Foundation (core, UI kit, layout, login) | ✅ |
| 1 | `doc/week1/` | Branches, Inventories, Categories, Item Units, Customers, Suppliers, Products, Product Stock, Employees, Users | ✅ |
| 2 | `doc/week2/` | Week 1 changes, Currencies, Product units, Stock movements + Item card, Purchase quotations / invoices / returns; closing refactor (shared document pieces, lazy pages) | ✅ |
| 3 | `doc/week3/` | Old screens + movement types, Sales quotations / invoices / returns, Stock transfers, Stock counts; week-end test (403 tests green) + closing review | ✅ |
| 4 | `doc/week4/` | Week 4 prep (old screens: branch cash box, balances, delete rules, credit limit, invoice payment labels, product delete), Chart of accounts, Journal entries (list + details + "عرض القيد" + manual form), Receipt / payment vouchers (+ تحصيل / سداد links), Statements (customer / supplier / account ledger + links), Trial balance, Integrity check; week-end test (Week 4 specs + old screens + cross-page routes + leftover check of vouchers / entries / accounts) … | 🔄 |

Update this table when a page is finished.
