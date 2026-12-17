// The Arabic texts of utils/errors.js: one message per backend code, the field labels and the exact messages of a
// code + field pair (header fields and document / journal lines). Only errors.js reads these maps (documentLines.js
// also shows LINE_TAX_ERROR); pages call getErrorMessage. Add new codes / field labels here when new docs arrive.

// Week 9: the error of a line's «الضريبة %» (also the browser's check: utils/documentLines.js validateLineTax).
export const LINE_TAX_ERROR = "نسبة الضريبة في السطر لازم تكون من 0 لـ 100 (رقمين عشريين بالكتير)";

export const ERROR_AR = {
  VALIDATION_FAILED: "البيانات المدخلة غير صحيحة، راجع حقل {field}",
  // An id in the body points to a missing OR deleted record, e.g. "الفرع غير موجود أو محذوف".
  DOES_NOT_EXIST: "{field} غير موجود أو محذوف",
  BAD_REQUEST: "لا يمكن تنفيذ الطلب، راجع البيانات وحاول مرة أخرى",
  UNAUTHORIZED: "يجب تسجيل الدخول أولاً",
  FORBIDDEN: "ليس لديك صلاحية لتنفيذ هذه العملية",
  NOT_FOUND: "العنصر المطلوب غير موجود أو تم حذفه",
  ALREADY_EXISTS: "{field} مستخدم بالفعل، اختر قيمة أخرى",
  BELONGS_TO_DELETED: "{field} مرتبط بسجل محذوف ولا يمكن استخدامه",
  INTERNAL_ERROR: "حدث خطأ غير متوقع، حاول مرة أخرى لاحقاً",
  // Week 2: documents and stock.
  INVALID_STATUS: "لا يمكن تنفيذ العملية في حالة المستند الحالية",
  INSUFFICIENT_STOCK: "الكمية المتاحة في المخزن غير كافية",
  QUANTITY_EXCEEDED: "الكمية أكبر من المسموح بإرجاعه",
  // Week 4: accounting.
  CREDIT_LIMIT_EXCEEDED: "تم تجاوز الحد الائتماني للعميل، راجع رصيد العميل والمتبقي من الفاتورة",
  UNBALANCED_ENTRY: "القيد غير متوازن: مجموع المدين لا يساوي مجموع الدائن",
  // Week 6: POST /system/backups failed (500; the reason is in GET /system/status lastError).
  BACKUP_FAILED: "النسخة الاحتياطية فشلت. بلّغ الدعم الفني",
};

export const FIELD_AR = {
  username: "اسم المستخدم",
  password: "كلمة المرور",
  email: "البريد الإلكتروني",
  // Week 5: a user's role (GET /roles).
  roleId: "الدور",
  employeeId: "الموظف",
  // Week 7 (week7flow): a journal line's vehicle; the employee's driving licence.
  vehicleId: "العربية",
  drivingLicenseNumber: "رقم رخصة القيادة",
  drivingLicenseExpiry: "تاريخ انتهاء الرخصة",
  branchId: "الفرع",
  nationalId: "الرقم القومي",
  fullName: "الاسم بالكامل",
  name: "الاسم",
  address: "العنوان",
  barcode: "الباركود",
  categoryId: "التصنيف",
  productIds: "الأصناف", // Week 9: «تعديل الضريبة» (PATCH /products/tax-percent)
  primaryItemUnitId: "الوحدة الأساسية",
  productId: "الصنف",
  itemType: "نوع الصنف",
  costingMethod: "طريقة حساب التكلفة",
  retailPrice: "سعر التجزئة",
  wholesalePrice: "سعر الجملة",
  bulkWholesalePrice: "سعر جملة الجملة",
  reorderLimit: "حد إعادة الطلب",
  hasExpiryDate: "تاريخ الصلاحية",
  quantity: "الكمية",
  // Week 2: the stock cost is the weighted average cost.
  costPrice: "متوسط التكلفة",
  hireDate: "تاريخ التعيين",
  phone: "الهاتف",
  taxNumber: "الرقم الضريبي",
  commercialRecord: "السجل التجاري",
  contactPerson: "الشخص المسؤول",
  creditLimit: "الحد الائتماني",
  openingBalance: "الرصيد الافتتاحي",

  // Week 2 (labels from the module docs in ../backend/doc/week2/).
  code: "الكود",
  symbol: "الرمز",
  isDefault: "العملة الأساسية",
  currencyId: "العملة",
  exchangeRate: "سعر الصرف",
  itemUnitId: "الوحدة",
  factor: "عدد القطع في الوحدة",
  supplierId: "المورد",
  warehouseId: "المخزن",
  quotationDate: "تاريخ العرض",
  validUntil: "صالح حتى",
  invoiceDate: "تاريخ الفاتورة",
  dueDate: "تاريخ الاستحقاق",
  returnDate: "تاريخ المرتجع",
  supplierInvoiceNumber: "رقم فاتورة المورد",
  paymentType: "طريقة الدفع",
  paidAmount: "المدفوع",
  refundAmount: "المبلغ المسترد",
  discountPercent: "نسبة الخصم",
  discountValue: "قيمة الخصم",
  taxPercent: "نسبة الضريبة",
  unitPrice: "سعر الوحدة",
  unitCost: "سعر شراء الوحدة",
  batchNumber: "رقم التشغيلة",
  expiryDate: "تاريخ الصلاحية",
  reason: "السبب",
  notes: "الملاحظات",
  lines: "البنود",
  status: "الحالة",
  purchaseInvoiceId: "فاتورة الشراء",
  purchaseInvoiceLineId: "بند الفاتورة الأصلي",
  // Week 3 (sales documents): DOES_NOT_EXIST → "العميل غير موجود أو محذوف".
  customerId: "العميل",
  // Sales returns (sales-returns.txt).
  salesInvoiceId: "فاتورة البيع",
  salesInvoiceLineId: "بند الفاتورة الأصلي",
  // Stock transfers (stock-transfers.txt): DOES_NOT_EXIST → "المخزن المحوَّل منه غير موجود أو محذوف".
  transferDate: "تاريخ التحويل",
  fromWarehouseId: "المخزن المحوَّل منه",
  toWarehouseId: "المخزن المحوَّل إليه",
  // Stock counts (stock-counts.txt).
  countDate: "تاريخ الجرد",
  lineId: "البند",
  countedQuantity: "الكمية الفعلية",
  // Chart of accounts (accounts.txt).
  parentId: "الحساب الرئيسي",
  isCash: "خزنة / بنك",
  // Journal entries (journal-entries.txt).
  entryDate: "تاريخ القيد",
  description: "البيان",
  accountId: "الحساب",
  debit: "مدين",
  credit: "دائن",
  // Receipt / payment vouchers (vouchers.txt): DOES_NOT_EXIST → "الخزنة / البنك غير موجود أو محذوف".
  voucherDate: "تاريخ السند",
  cashAccountId: "الخزنة / البنك",
  partyType: "نوع الطرف",
  amount: "المبلغ",
  reference: "رقم الإيصال / التحويل",
  // Week 5: company settings (إعدادات الشركة).
  companyName: "اسم الشركة",
  companyNameEn: "الاسم بالإنجليزي",
  invoiceFooter: "تذييل الفاتورة",
  etaActivityCode: "كود النشاط",
  defaultTaxPercent: "الضريبة الافتراضية للصنف الجديد %",
  logo: "الشعار",
  // Week 5 ETA fields (FRONTEND_WEEK5_READ_FIRST 0.14; nationalId is above).
  etaBranchCode: "كود الفرع عند المصلحة",
  etaUnitCode: "كود الوحدة عند المصلحة",
  etaCodeType: "نوع كود الصنف",
  etaItemCode: "كود الصنف عند المصلحة",
  customerType: "نوع العميل",
  governorate: "المحافظة",
  city: "المدينة",
  street: "الشارع",
  buildingNumber: "رقم المبنى",
  // Week 5 import from Excel.
  file: "الملف",
  // Query string of the paginated lists.
  page: "رقم الصفحة",
  pageSize: "عدد الصفوف في الصفحة",
  dateFrom: "من تاريخ",
  dateTo: "إلى تاريخ",
  type: "نوع الحركة",
  search: "البحث",
  // Week 6: the query keys of the reports (doc/week6/reports.txt).
  date: "التاريخ",
  asOf: "في تاريخ",
  days: "عدد الأيام",
  groupBy: "تجميع حسب",
  includeZero: "إظهار الصفري",
  // Week 8 (FRONTEND_WEEK8_READ_FIRST 0.4 / 0.8).
  warrantyMonths: "مدة الضمان (شهور)",
  condition: "حالة البضاعة",
  // Week 8 maintenance orders (maintenance-orders.txt): a VALIDATION_FAILED / DOES_NOT_EXIST of these fields.
  serialNumber: "الرقم التسلسلي",
  receivedDate: "تاريخ الاستلام",
  expectedDate: "التاريخ المتوقع",
  deliveredDate: "تاريخ التسليم",
  complaint: "الشكوى",
  diagnosis: "التشخيص",
  technicianId: "الفني",
  chargeInvoiceId: "فاتورة الأجرة",
  result: "النتيجة",
  // Week 11 (hr.txt, payroll.txt): the salary data, the payroll settings, attendance, bonuses / penalties, advances
  // and the money of a payroll (an audit line's changes; "***" without payroll.view is shown as it is).
  basicSalary: "المرتب الأساسي",
  allowance: "البدل الثابت",
  insuranceDeduction: "التأمينات",
  payrollDayDivisor: "عدد أيام الشهر في حساب المرتب",
  workHoursPerDay: "ساعات العمل في اليوم",
  overtimeMultiplier: "معامل الساعة الإضافية",
  records: "الموظفين",
  lateMinutes: "دقايق التأخير",
  overtimeMinutes: "دقايق الإضافي",
  month: "الشهر",
  advanceDate: "تاريخ السلفة",
  installmentAmount: "القسط الشهري",
  startMonth: "أول شهر خصم",
  payDate: "تاريخ الصرف",
  employeesCount: "عدد الموظفين",
  earnedTotal: "المستحق",
  insuranceTotal: "التأمينات",
  advanceTotal: "السلف",
  netTotal: "الصافي",
};

// Week 8: the damaged-goods warehouse (مخزن التالف). BAD_REQUEST + warehouseId means "a warehouse of another branch"
// (CODE_FIELD_AR below) OR one of these two refusals, told apart ONLY by their stable English text (CLAUDE.md §3
// rule 9; FRONTEND_WEEK8_READ_FIRST 0.6 / 0.8, week8flow §7.2: "the same 400 message everywhere"). Also on a line
// field ("lines.N.warehouseId": a maintenance order's parts). Checked before CODE_FIELD_AR.
// An item matches by `starts` (the message starts with it) or `includes` (contains it).
export const DAMAGED_WAREHOUSE_AR = "ده مخزن التالف: مينفعش يتستخدم هنا";
export const PURCHASE_COSTS_BLOCK_CANCEL_AR = "الفاتورة عليها مصاريف شراء مرحّلة: الغيها الأول";
export const STABLE_MESSAGE_AR = [
  // Sales / purchase invoices and quotations, converting a quotation, the opening stock (screen + Excel import).
  { code: "BAD_REQUEST", field: "warehouseId", starts: "This is the damaged-goods warehouse", text: DAMAGED_WAREHOUSE_AR },
  // A DAMAGED sales return sent with another warehouse (the form never sends one: a frontend bug if it shows).
  {
    code: "BAD_REQUEST",
    field: "warehouseId",
    starts: "warehouseId must be the branch's damaged-goods warehouse",
    text: "المرتجع التالف بيدخل مخزن التالف بتاع الفرع بس: احفظه تاني من غير ما تختار مخزن",
  },
  // Week 10 (FRONTEND_WEEK10_READ_FIRST 0.4): a purchase invoice cancel refused while a POSTED purchase cost points
  // to it: "This invoice has N POSTED purchase cost(s): cancel them first" (the same code + field as the POSTED
  // return refusal of CODE_FIELD_AR "BAD_REQUEST:status"; told apart by this stable text, `includes`: N changes).
  {
    code: "BAD_REQUEST",
    field: "status",
    includes: "POSTED purchase cost",
    text: PURCHASE_COSTS_BLOCK_CANCEL_AR,
  },
];

// One exact message for a code + field pair (wins over the general ERROR_AR text).
// Key: "<code>:<field>". Only header fields here: a line error ("lines.N.<field>") never matches.
export const CODE_FIELD_AR = {
  // A create where the SERVER picks the code: the server retries random codes (backend 9ac7c70); kept only
  // as a fallback. The user never typed a code → never "الكود مستخدم بالفعل".
  // (Currencies: the user types the code → CurrencyFormModal has its own message first.)
  "ALREADY_EXISTS:code": "تعذر إنشاء كود تلقائي، اضغط حفظ مرة أخرى",
  // Product stock: the product is already in this warehouse.
  "ALREADY_EXISTS:productId": "هذا الصنف موجود بالفعل في هذا المخزن، عدّل الكمية بدلاً من إضافته",
  // Product stock: SERVICE products can't be put in a warehouse.
  "BAD_REQUEST:productId": "الأصناف الخدمية ليس لها مخزون",
  // Products: the primary unit is locked once the product has stock movements or product units.
  "BAD_REQUEST:primaryItemUnitId": "لا يمكن تغيير الوحدة الأساسية بعد استخدام الصنف (له حركات مخزن أو وحدات)",
  // Products: a product that is in a warehouse can't become SERVICE.
  "BAD_REQUEST:itemType": "لا يمكن تحويل الصنف إلى خدمي وهو موجود في مخزن",
  // Users: a user linked to an employee must be in the employee's branch.
  "BAD_REQUEST:branchId": "فرع المستخدم يجب أن يكون نفس فرع الموظف",
  // Product units (product-units.txt). On these endpoints BAD_REQUEST + itemUnitId only means "this is
  // the product's primary unit". Its other meaning ("unit is not defined for this product") only comes
  // from document lines, where the field is "lines.N.itemUnitId" → LINE_CODE_FIELD_AR below.
  "BAD_REQUEST:itemUnitId": "هذه هي الوحدة الأساسية للصنف (معاملها 1) ولا يمكن إضافتها مرة أخرى",
  "ALREADY_EXISTS:itemUnitId": "هذه الوحدة معرفة بالفعل لهذا الصنف",
  "DOES_NOT_EXIST:itemUnitId": "الوحدة غير موجودة أو محذوفة",
  "BELONGS_TO_DELETED:itemUnitId": "هذه الوحدة كانت مضافة وحُذفت، أضفها من جديد من زر إضافة وحدة",
  // Week 2 documents (purchase-quotations.txt; invoices / returns use the same fields).
  // (A percent above 100 never comes as BAD_REQUEST: the DTO's @Max answers first with VALIDATION_FAILED.)
  "VALIDATION_FAILED:lines": "يجب إضافة بند واحد على الأقل",
  "BAD_REQUEST:warehouseId": "المخزن يجب أن يكون تابعًا لنفس الفرع",
  "BAD_REQUEST:validUntil": "تاريخ الصلاحية لا يمكن أن يكون قبل تاريخ العرض",
  "BAD_REQUEST:discountValue": "قيمة الخصم أكبر من الإجمالي",
  // Converting a quotation / an invoice without a currency: there is no default currency.
  "BAD_REQUEST:currencyId": "لا توجد عملة أساسية، أضف عملة أولًا",
  "DOES_NOT_EXIST:currencyId": "العملة غير موجودة أو محذوفة",
  // Purchase invoices (purchase-invoices.txt + the service code).
  // exchangeRate: a foreign currency without a rate, OR the default currency with a rate other than 1.
  "BAD_REQUEST:exchangeRate": "سعر الصرف مطلوب للعملة غير الأساسية (والعملة الأساسية سعرها 1)",
  // آجل: the paid amount is above the net total.
  "BAD_REQUEST:paidAmount": "المدفوع أكبر من صافي الفاتورة",
  // The due date may be the invoice day itself, never before it.
  "BAD_REQUEST:dueDate": "تاريخ الاستحقاق لا يمكن أن يكون قبل تاريخ الفاتورة",
  // Only the invoice cancel (purchase AND sales) sends BAD_REQUEST + status: a POSTED return points to the invoice.
  // (A wrong status is 409 INVALID_STATUS, another code.)
  "BAD_REQUEST:status": "لا يمكن إلغاء الفاتورة لأن عليها مرتجع مُرحّل، ألغِ المرتجع أولًا",
  // Purchase returns (purchase-returns.txt + the service code).
  // A linked return's invoice must be POSTED (on save; the details page says it its own way on post).
  "BAD_REQUEST:purchaseInvoiceId": "يجب اختيار فاتورة شراء مُرحّلة",
  // فاتورة is feminine: the general DOES_NOT_EXIST text would say "غير موجود".
  "DOES_NOT_EXIST:purchaseInvoiceId": "فاتورة الشراء غير موجودة أو محذوفة",
  // Sales returns: the same two for the sales invoice (customer / branch / warehouse are never sent: no BAD_REQUEST).
  "BAD_REQUEST:salesInvoiceId": "يجب اختيار فاتورة بيع مُرحّلة",
  "DOES_NOT_EXIST:salesInvoiceId": "فاتورة البيع غير موجودة أو محذوفة",
  // A linked return with another supplier than the invoice's (only returns send this pair).
  "BAD_REQUEST:supplierId": "المورد يجب أن يكون مورد الفاتورة",
  // The refund is above the return's net total.
  "BAD_REQUEST:refundAmount": "المبلغ المسترد أكبر من صافي المرتجع",
  // Stock transfers: the same warehouse in "من مخزن" and "إلى مخزن" (only transfers send this pair).
  "BAD_REQUEST:toWarehouseId": "المخزن المحوَّل إليه يجب أن يكون مختلفًا عن المخزن المحوَّل منه",
  // Week 4: only POST /purchase-invoices/:id/post — another POSTED invoice of the same supplier has this number
  // (the other invoice's code is in the English message: never parsed).
  "BAD_REQUEST:supplierInvoiceNumber": "رقم فاتورة المورد مسجل على فاتورة مرحّلة أخرى لنفس المورد",
  // Week 4: a linked return (purchase / sales) dated before its invoice (save AND post).
  "BAD_REQUEST:returnDate": "يجب أن يكون تاريخ المرتجع في يوم الفاتورة أو بعده",
  // (No global "BAD_REQUEST:id": it means another thing on customers / suppliers / products → each page.)
  // Week 4 journal entries (journal-entries.txt). UNBALANCED_ENTRY + "lines" = fewer than 2 lines with an amount OR
  // total debit ≠ total credit (one text for both). Only the journal sends these three pairs.
  "UNBALANCED_ENTRY:lines": "يجب أن يكون في القيد سطران على الأقل بمبلغ، وأن يتساوى مجموع المدين مع مجموع الدائن",
  // Edit / delete / post / cancel of an automatic entry (sourceType ≠ MANUAL).
  "BAD_REQUEST:sourceType": "هذا قيد آلي؛ لإلغائه ألغِ المستند نفسه",
  "BAD_REQUEST:isReversal": "لا يمكن إلغاء قيد عكسي",
  // Week 5 branch scope (FRONTEND_WEEK5_READ_FIRST PART 4): a scoped user saving in another branch. The field = the
  // input that points there (a transfer's source, a count's warehouse, a linked return's invoice). branchId has two
  // meanings: another branch, OR a scoped user whose account has no branch.
  "FORBIDDEN:fromWarehouseId": "مسموح لك تشتغل على فرعك بس",
  "FORBIDDEN:warehouseId": "مسموح لك تشتغل على فرعك بس",
  "FORBIDDEN:purchaseInvoiceId": "مسموح لك تشتغل على فرعك بس",
  "FORBIDDEN:salesInvoiceId": "مسموح لك تشتغل على فرعك بس",
  "FORBIDDEN:branchId": "مسموح لك تشتغل على فرعك بس (ولو حسابك مش مربوط بفرع كلّم مدير النظام)",
  // Week 6 reports (FRONTEND_WEEK6_READ_FIRST PART 1 + 3): only the reports' query sends these pairs.
  "BAD_REQUEST:dateTo": "تاريخ النهاية لازم يكون بعد تاريخ البداية أو نفس اليوم",
  // days of the expiry report: 0, over 365, a decimal or a word.
  "VALIDATION_FAILED:days": "عدد الأيام لازم يكون رقم صحيح من 1 لـ 365",
  // groupBy of the sales / purchases reports: missing or not in the kind's list.
  "VALIDATION_FAILED:groupBy": "اختار تجميع حسب",
  // date of the daily report (and the Dashboard): not YYYY-MM-DD or a day that doesn't exist (2026-11-31).
  "VALIDATION_FAILED:date": "التاريخ غير صحيح",
};

// The key part of an error about a WHOLE line (field "lines.N", no sub-field). No line field is called "line".
export const WHOLE_LINE = "line";

// The same idea for a document line ("lines.N.<field>"): key "<code>:<field>" without "lines.N.".
// The result gets the "البند رقم N+1: " prefix like every line error.
export const LINE_CODE_FIELD_AR = {
  // The line's unit is neither the product's primary unit nor one of its product units.
  "BAD_REQUEST:itemUnitId": "هذه الوحدة غير معرفة لهذا الصنف",
  // Each text must be true for EVERY case the code can mean:
  // VALIDATION_FAILED on a line discount value = both discounts sent OR a bad value (negative, 5 decimals).
  "VALIDATION_FAILED:discountValue": "قيمة خصم البند غير صحيحة",
  // BAD_REQUEST on a line discount = bigger than quantity × price.
  "BAD_REQUEST:discountValue": "الخصم أكبر من قيمة البند",
  // VALIDATION_FAILED on a quantity = 0, negative or more than 4 decimals.
  "VALIDATION_FAILED:quantity": "الكمية يجب أن تكون أكبر من صفر وبحد أقصى 4 أرقام عشرية",
  // Purchase invoices: the product has an expiry date and the line has none (create / update / post).
  // (A badly formatted date is the same pair, but the form only sends real "YYYY-MM-DD" days.)
  "VALIDATION_FAILED:expiryDate": "تاريخ الصلاحية مطلوب لهذا الصنف",
  // Purchase returns: a linked line pointing to a line of another invoice.
  "BAD_REQUEST:purchaseInvoiceLineId": "هذا البند ليس من بنود الفاتورة",
  // Sales returns: the same for a sales invoice line.
  "BAD_REQUEST:salesInvoiceLineId": "هذا البند ليس من بنود الفاتورة",
  // Stock transfers: a SERVICE product on a line. Only the transfers send this pair on a LINE (sales lines allow
  // SERVICE; invoice / return posts skip SERVICE lines; product stock sends the header "productId" above).
  "BAD_REQUEST:productId": "لا يمكن تحويل صنف خدمي (ليس له مخزون)",
  // Week 9 (FRONTEND_WEEK9_READ_FIRST PART 2 A): a line's rate < 0, > 100 or with 3 decimals (quotations, invoices,
  // a not-linked purchase return). A sales return line answers the same pair when a rate IS sent ("should not
  // exist"), but the sales return form never sends one: the text below is the only reachable case.
  "VALIDATION_FAILED:taxPercent": LINE_TAX_ERROR,
  // Stock counts: a lineId that is not a line of this count (only counts send lineId; nothing is saved).
  "BAD_REQUEST:lineId": "هذا البند ليس من بنود هذا الجرد",
  // Stock counts: a negative count, more than 4 decimals or a missing value (only counts send countedQuantity).
  "VALIDATION_FAILED:countedQuantity": "الكمية الفعلية يجب أن تكون صفر أو أكثر (4 أرقام عشرية بحد أقصى)",
  // Journal entry lines (journal-entries.txt). No document line has accountId / debit / credit, and a document's
  // customerId / supplierId is a header field (CODE_FIELD_AR): these keys only come from a journal entry.
  // UNBALANCED_ENTRY on a WHOLE line (field "lines.N", key WHOLE_LINE): a debit AND a credit on one line.
  // (The prefix already says "السطر رقم N:", so the text does not repeat it.)
  [`UNBALANCED_ENTRY:${WHOLE_LINE}`]: "يجب أن يكون مدينًا أو دائنًا فقط، وليس الاثنين",
  // BAD_REQUEST on the account = a group account OR 1104 المخزون in a manual entry.
  "BAD_REQUEST:accountId": "لا يمكن القيد على هذا الحساب: حساب رئيسي أو حساب المخزون (1104) — اختر حسابًا فرعيًا آخر",
  "DOES_NOT_EXIST:accountId": "الحساب غير موجود أو محذوف",
  // BAD_REQUEST on the customer / supplier = missing on 1103 / 2101 OR sent on another account.
  "BAD_REQUEST:customerId": "اختر العميل لسطر حساب العملاء (1103)، ولا يُستخدم العميل على أي حساب آخر",
  "BAD_REQUEST:supplierId": "اختر المورد لسطر حساب الموردين (2101)، ولا يُستخدم المورد على أي حساب آخر",
  // Week 7 (FRONTEND_WEEK7_READ_FIRST 0.9): BAD_REQUEST on the employee = missing on 1107 OR sent on another account;
  // on the vehicle = a vehicle on an account that is not an expense. A deleted vehicle: feminine text.
  "BAD_REQUEST:employeeId": "اختر الموظف لسطر حساب سلف وعهد الموظفين (1107)، ولا يُستخدم الموظف على أي حساب آخر",
  "BAD_REQUEST:vehicleId": "العربية بتتحط على حساب مصروفات بس",
  "DOES_NOT_EXIST:vehicleId": "العربية غير موجودة أو محذوفة",
  // VALIDATION_FAILED on an amount = negative, more than 2 decimals or not a number.
  "VALIDATION_FAILED:debit": "المبلغ يجب أن يكون صفرًا أو أكثر برقمين عشريين بحد أقصى",
  "VALIDATION_FAILED:credit": "المبلغ يجب أن يكون صفرًا أو أكثر برقمين عشريين بحد أقصى",
};

export const UNKNOWN_FIELD_AR = "أحد الحقول";
export const NETWORK_ERROR_AR = "تعذر الاتصال بالخادم، تحقق من الاتصال وحاول مرة أخرى";
export const LOGIN_FAILED_AR = "اسم المستخدم أو كلمة المرور غير صحيحة";
// 413 (a JSON body over 1mb, FRONTEND_WEEK5_READ_FIRST 0.15): its code is BAD_REQUEST with field null.
export const PAYLOAD_TOO_LARGE_AR = "حجم البيانات المرسلة كبير جدًا";
