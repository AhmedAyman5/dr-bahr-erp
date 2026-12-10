// Plain functions of the vehicle expense form (VehicleExpenseForm / components/VehicleExpenseEditor): the field matrix
// by type, starting values, the unsaved-changes check, the client checks, the vehicle options and the server errors.
// No React, no API (the body is built in vehicleExpensesApi.js). NOT named vehicleExpenseForm.js: on Windows the lazy
// import of VehicleExpenseForm(.jsx) would load it (CLAUDE.md §9).
// Docs: ../backend/doc/week7/vehicle-expenses.txt ("The rules", "Suggested Arabic messages"), week7flow.txt §11.3.
//
// The form (typed TEXT for the numbers):
//   { vehicleId, expenseDate, type, amount, liters, odometer, nextServiceKm, nextServiceDate,
//     payment ("PAID" | "CREDIT"), cashAccountId, supplierId, driverId, reference, notes }
// payment is screen only: «مدفوع» → cashAccountId is sent, «آجل على مورد» → supplierId (exactly one, decision 8).
import { toDay, todayDay } from "../../utils/dates";
import { getErrorMessage } from "../../utils/errors";
import { VEHICLE_EXPENSE_TYPES, VEHICLE_STATUSES, getLabel } from "../../utils/labels";
import { validateMoney } from "../../utils/money";

export const REFERENCE_MAX = 100;
export const NOTES_MAX = 500;

// Which type shows which field (vehicle-expenses.txt "The form"): "required" / "optional" / missing = hidden.
const FUEL_FIELDS = { liters: "required", odometer: "required" };
const MAINTENANCE_FIELDS = { odometer: "optional", nextServiceKm: "optional", nextServiceDate: "optional" };
const OTHER_FIELDS = { odometer: "optional" };

// typeFields("FUEL") → { liters: "required", odometer: "required" }. No type yet → nothing.
export function typeFields(type) {
  if (!type) return {};
  if (type === "FUEL") return FUEL_FIELDS;
  if (type === "MAINTENANCE") return MAINTENANCE_FIELDS;
  return OTHER_FIELDS;
}

export const PAYMENT_OPTIONS = [
  { value: "PAID", label: "مدفوع", hint: "اتدفع من خزنة أو بنك أو عهدة العربية" },
  { value: "CREDIT", label: "آجل على مورد", hint: "الورشة لسه ليها الفلوس: بيزيد رصيد المورد" },
];

const numberText = (value) => (value === null || value === undefined ? "" : String(Number(value)));

const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

// Starting values: the saved DRAFT (edit) or an empty form. prefill (new, from the query string) =
// { vehicleId, type, cashAccountId, date }: the vehicle (+ its driver), a known type, a cash account of the «اتدفع من»
// list, a "YYYY-MM-DD" date — anything unknown is ignored. lists = { vehicles, cashAccounts (null = not loaded) }.
export function getInitialForm(expense, lists, prefill = {}) {
  if (expense) {
    return {
      vehicleId: expense.vehicleId,
      expenseDate: toDay(expense.expenseDate),
      type: expense.type,
      amount: numberText(expense.amount),
      liters: numberText(expense.liters),
      odometer: numberText(expense.odometer),
      nextServiceKm: numberText(expense.nextServiceKm),
      nextServiceDate: toDay(expense.nextServiceDate),
      payment: expense.supplierId ? "CREDIT" : "PAID",
      cashAccountId: expense.cashAccountId ?? "",
      supplierId: expense.supplierId ?? "",
      driverId: expense.driverId ?? "",
      reference: expense.reference ?? "",
      notes: expense.notes ?? "",
    };
  }
  const vehicle = lists.vehicles.find((item) => item.id === prefill.vehicleId);
  const cashKnown = (lists.cashAccounts ?? []).some((account) => account.id === prefill.cashAccountId);
  return {
    vehicleId: vehicle?.id ?? "",
    expenseDate: DAY_PATTERN.test(prefill.date ?? "") ? prefill.date : todayDay(),
    type: VEHICLE_EXPENSE_TYPES.some((item) => item.value === prefill.type) ? prefill.type : "",
    amount: "",
    liters: "",
    odometer: "",
    nextServiceKm: "",
    nextServiceDate: "",
    payment: "PAID",
    cashAccountId: cashKnown ? prefill.cashAccountId : "",
    supplierId: "",
    driverId: vehicle?.driverId ?? "",
    reference: "",
    notes: "",
  };
}

export function isFormDirty(form, initialForm) {
  return Object.keys(initialForm).some((key) => form[key] !== initialForm[key]);
}

// The vehicles dropdown: the active ones first (then في الصيانة / متوقفة), each "<plate> — <name>", its status +
// branch under it, found by its code too.
export function vehicleOptions(vehicles) {
  const order = { ACTIVE: 0, MAINTENANCE: 1, INACTIVE: 2 };
  return [...vehicles]
    .sort((a, b) => (order[a.status] ?? 3) - (order[b.status] ?? 3))
    .map((vehicle) => ({
      value: vehicle.id,
      label: `${vehicle.plateNumber} — ${vehicle.name}`,
      sub: `${getLabel(VEHICLE_STATUSES, vehicle.status)} · ${vehicle.branch?.name ?? ""}`,
      keywords: vehicle.code,
    }));
}

const AMOUNT_ERROR = "المبلغ لازم يكون أكبر من صفر وبحد أقصى رقمين عشريين";
const LITERS_ERROR = "اكتب عدد اللترات";
const ODOMETER_ERROR = "اكتب قراية العداد";
const KM_ERROR = "رقم صحيح من غير كسور (كيلومترات)";
const NEXT_KM_ERROR = "الصيانة الجاية لازم تكون أكبر من قراية العداد";
const NEXT_DATE_ERROR = "تاريخ الصيانة الجاية لازم يكون بعد تاريخ المصروف أو في نفس اليوم";

const isWholeNumber = (text) => /^\d+$/.test(text);

// "" when a positive money text with at most 2 decimals.
function positiveMoneyError(text, emptyError) {
  const value = String(text ?? "").trim();
  if (!value) return emptyError;
  if (validateMoney(value) || Number(value) <= 0) return AMOUNT_ERROR;
  return "";
}

// Client checks. invalid = DateInput's flags { expenseDate, nextServiceDate }. → { ok, errors }
export function validateForm(form, invalid) {
  const errors = {};
  const fields = typeFields(form.type);
  if (!form.vehicleId) errors.vehicleId = "اختر العربية";
  if (invalid.expenseDate) errors.expenseDate = "تاريخ غير صحيح";
  else if (!form.expenseDate) errors.expenseDate = "اكتب تاريخ المصروف";
  if (!form.type) errors.type = "اختر نوع المصروف";
  const amountError = positiveMoneyError(form.amount, "اكتب المبلغ");
  if (amountError) errors.amount = amountError;

  if (fields.liters) {
    const litersError = positiveMoneyError(form.liters, LITERS_ERROR);
    if (litersError) errors.liters = litersError === AMOUNT_ERROR ? "اللترات لازم تكون أكبر من صفر وبحد أقصى رقمين عشريين" : litersError;
  }
  const odometer = form.odometer.trim();
  const nextKm = fields.nextServiceKm ? form.nextServiceKm.trim() : "";
  if (fields.odometer) {
    if (odometer && !isWholeNumber(odometer)) errors.odometer = KM_ERROR;
    else if (!odometer && (fields.odometer === "required" || nextKm)) errors.odometer = ODOMETER_ERROR;
  }
  if (nextKm) {
    if (!isWholeNumber(nextKm)) errors.nextServiceKm = KM_ERROR;
    else if (odometer && isWholeNumber(odometer) && Number(nextKm) <= Number(odometer)) errors.nextServiceKm = NEXT_KM_ERROR;
  }
  if (fields.nextServiceDate) {
    if (invalid.nextServiceDate) errors.nextServiceDate = "تاريخ غير صحيح";
    else if (form.nextServiceDate && form.expenseDate && form.nextServiceDate < form.expenseDate) {
      errors.nextServiceDate = NEXT_DATE_ERROR;
    }
  }

  if (form.payment === "PAID" && !form.cashAccountId) errors.cashAccountId = "اختر الخزنة أو البنك أو العهدة اللي اتدفع منها";
  if (form.payment === "CREDIT" && !form.supplierId) errors.supplierId = "اختر المورد (الورشة)";
  if (form.reference.trim().length > REFERENCE_MAX) errors.reference = `الحد الأقصى ${REFERENCE_MAX} حرف`;
  if (form.notes.trim().length > NOTES_MAX) errors.notes = `الحد الأقصى ${NOTES_MAX} حرف`;
  return { ok: Object.keys(errors).length === 0, errors };
}

// ---- Server errors (texts of THIS page) ----

export const FORM_FIELDS = [
  "vehicleId",
  "expenseDate",
  "type",
  "amount",
  "liters",
  "odometer",
  "nextServiceKm",
  "nextServiceDate",
  "cashAccountId",
  "supplierId",
  "driverId",
  "reference",
  "notes",
];

// A choice that no longer exists (DOES_NOT_EXIST): what to clear (the lists are then loaded again).
export const CLEAR_ON_MISSING = {
  vehicleId: { vehicleId: "", driverId: "" },
  cashAccountId: { cashAccountId: "" },
  supplierId: { supplierId: "" },
  driverId: { driverId: "" },
};

const EXPENSE_ERRORS = {
  "VALIDATION_FAILED:liters": LITERS_ERROR,
  "VALIDATION_FAILED:odometer": ODOMETER_ERROR,
  "VALIDATION_FAILED:amount": AMOUNT_ERROR,
  "VALIDATION_FAILED:nextServiceKm": KM_ERROR,
  "BAD_REQUEST:liters": "اللترات للبنزين بس",
  "BAD_REQUEST:nextServiceKm": "الصيانة الجاية لازم تكون أكبر من العداد (وللصيانة بس)",
  "BAD_REQUEST:nextServiceDate": "تاريخ الصيانة الجاية لازم يكون بعد تاريخ المصروف (وللصيانة بس)",
  "BAD_REQUEST:cashAccountId": "اختر: اتدفع من خزنة أو بنك أو عهدة، أو آجل على مورد (واحد بس)",
  "DOES_NOT_EXIST:vehicleId": "العربية غير موجودة أو محذوفة",
  "DOES_NOT_EXIST:supplierId": "المورد غير موجود أو محذوف",
  "DOES_NOT_EXIST:driverId": "السواق غير موجود أو محذوف",
  "DOES_NOT_EXIST:cashAccountId": "الخزنة أو الحساب غير موجود أو محذوف",
  "FORBIDDEN:vehicleId": "العربية دي مش في فرعك",
  "INVALID_STATUS:status": "لا يمكن تنفيذ العملية على مصروف بهذه الحالة",
};

// The Arabic message of a save / action error: this page's texts first, else the general one.
export function getExpenseErrorMessage(err) {
  const { code, field } = err?.response?.data || {};
  if (code === "INVALID_STATUS") return EXPENSE_ERRORS["INVALID_STATUS:status"];
  if (code === "NOT_FOUND") return "المصروف غير موجود";
  return EXPENSE_ERRORS[`${code}:${field}`] ?? getErrorMessage(err);
}
