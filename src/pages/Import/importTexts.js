// Plain helpers of the import page (no React, no API): the 4 types, the Arabic texts of the row error codes, the
// client file check and the file / warehouse errors of the server.
// Docs: ../backend/doc/week5/import.txt, FRONTEND_WEEK5_READ_FIRST PART 9.
import { getErrorMessage } from "../../utils/errors";

export const OPENING_STOCK = "opening-stock";

// value = the type in the URL (/import/<type>, /import/templates/<type>); listPath = where the imported rows are.
export const IMPORT_TYPES = [
  {
    value: "products",
    label: "الأصناف",
    hint: "كل صف بيعمل صنف جديد (ومعاه وحدة إضافية لو كتبتها)",
    listLabel: "عرض الأصناف",
  },
  { value: "customers", label: "العملاء", hint: "كل صف بيعمل عميل جديد برصيده الافتتاحي", listLabel: "عرض العملاء" },
  { value: "suppliers", label: "الموردين", hint: "كل صف بيعمل مورد جديد برصيده الافتتاحي", listLabel: "عرض الموردين" },
  {
    value: OPENING_STOCK,
    label: "الأرصدة الافتتاحية",
    hint: "رصيد أول المدة لصنف مالوش رصيد في المخزن ده، وبيعمل قيد محاسبي",
    listLabel: "عرض رصيد المخزن",
  },
];

export function getImportType(value) {
  return IMPORT_TYPES.find((type) => type.value === value);
}

// The page that shows what was imported (opening stock: the warehouse's stock, /stock?inventory=<id>).
export function getListPath(type, warehouseId) {
  return type === OPENING_STOCK ? `/stock?inventory=${warehouseId}` : `/${type}`;
}

// The Arabic text of a row error (the server's English message is shown under it, small).
const ROW_ERROR_TEXTS = {
  VALIDATION_FAILED: "قيمة غلط أو ناقصة",
  DOES_NOT_EXIST: "مش موجود (اكتب الاسم زي ما هو في البرنامج)",
  ALREADY_EXISTS: "القيمة دي مستخدمة قبل كده",
  BAD_REQUEST: "قيمة مش مقبولة",
};

export function rowErrorText(code) {
  return ROW_ERROR_TEXTS[code] || "مشكلة في القيمة";
}

// Same limits as the server: .xlsx, at most 5 MB.
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const NOT_XLSX_TEXT = "الملف لازم يكون Excel بامتداد .xlsx";
const TOO_BIG_TEXT = "حجم الملف لازم يكون أقل من 5 ميجا";
export const NO_FILE_TEXT = "اختار ملف";
export const NO_WAREHOUSE_TEXT = "اختار المخزن";
export const PREVIEW_AGAIN_TEXT = "متسجلش أي صف: اعمل معاينة تاني";

// The client check BEFORE sending: "" when the file may be sent.
export function checkFile(file) {
  if (!file) return NO_FILE_TEXT;
  if (!file.name.toLowerCase().endsWith(".xlsx")) return NOT_XLSX_TEXT;
  if (file.size > MAX_FILE_BYTES) return TOO_BIG_TEXT;
  return "";
}

// The file's own errors (400, field "file"): their English messages are STABLE (import.txt, Mazen), so they are
// read by their start. Columns = the quoted header names of the message (shown in <bdi>).
const FILE_MESSAGES = [
  { test: /^file is required/, text: NO_FILE_TEXT },
  { test: /^The file must be an Excel/, text: NOT_XLSX_TEXT },
  { test: /^The file must be at most 5MB/, text: TOO_BIG_TEXT },
  { test: /^The file has \d+ rows: at most/, text: "أقصى عدد 5000 صف في المرة" },
  { test: /^The file has no data rows/, text: "الملف مفيهوش بيانات" },
  {
    test: /^(Unknown column|Missing column|The column .* appears twice)/,
    text: "عناوين الأعمدة لازم تكون زي القالب بالظبط",
    columns: true,
  },
  { test: /^The file has \d+ error\(s\)/, text: "الملف فيه أخطاء: اعمل معاينة الأول" },
];

function quotedNames(message) {
  return [...message.matchAll(/"([^"]+)"/g)].map((match) => match[1]).join("، ");
}

// A server error of the file box or the warehouse Select:
//   { field: "file", text, columns? }  |  { field: "warehouseId", text }  |  null (another error: the step's Alert).
export function getImportFieldError(error) {
  const { code, field, message } = error?.response?.data || {};
  if (error?.response?.status !== 400 && code !== "FORBIDDEN") return null;

  if (field === "warehouseId") {
    // Missing → "اختار المخزن"; deleted / another branch → the global texts (DOES_NOT_EXIST / FORBIDDEN).
    return { field, text: code === "VALIDATION_FAILED" ? NO_WAREHOUSE_TEXT : getErrorMessage(error) };
  }
  if (field !== "file") return null;

  const text = String(message ?? "");
  const known = FILE_MESSAGES.find((item) => item.test.test(text));
  if (!known) return { field, text: "الملف فيه مشكلة: نزّل القالب واملاه من الأول" };
  return { field, text: known.text, columns: known.columns ? quotedNames(text) : "" };
}

// The answer of a failed blob request (the template) is JSON inside a Blob: read it, so getErrorMessage sees
// { code, field }. Returns the same error object.
export async function readBlobError(error) {
  const data = error?.response?.data;
  if (data instanceof Blob) {
    try {
      error.response.data = JSON.parse(await data.text());
    } catch {
      error.response.data = {};
    }
  }
  return error;
}

// "12.5 كيلو" / "1.2 ميجا" for the chosen file.
export function formatFileSize(bytes) {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} ميجا`;
  return `${Math.max(1, Math.round(bytes / 1024))} كيلو`;
}
