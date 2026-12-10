// Plain functions of the vehicle form (components/VehicleFormModal): starting values, the client checks, the body
// (create = every filled field; edit = ONLY the changed fields, an emptied optional one = null) and the server
// errors. No React, no API. Docs: ../backend/doc/week7/vehicles.txt (1, 4 + "Suggested Arabic messages"),
// week7flow.txt §11.2.
//
// The form keeps the typed TEXT of every field (numbers too):
//   { plateNumber, name, branchId, driverId, brand, model, year, capacityKg, status, currentOdometer,
//     purchaseDate, purchasePrice, notes }
// Never in a body: code, warehouseId, custodyAccountId (the server makes the warehouse and the custody: 400).
import { toDay } from "../../utils/dates";
import { getErrorMessage } from "../../utils/errors";
import { validateMoney } from "../../utils/money";

export const PLATE_MAX = 30;
export const NAME_MAX = 100;
export const BRAND_MAX = 50;
export const NOTES_MAX = 500;
const YEAR_MIN = 1900;
const YEAR_MAX = 2100;

// Starting values: the saved vehicle (edit) or an empty form (new: the branch when the user has exactly one,
// status شغالة, odometer 0).
export function getInitialForm(vehicle, branches) {
  if (vehicle) {
    return {
      plateNumber: vehicle.plateNumber,
      name: vehicle.name,
      branchId: vehicle.branchId,
      driverId: vehicle.driverId ?? "",
      brand: vehicle.brand ?? "",
      model: vehicle.model ?? "",
      year: vehicle.year === null ? "" : String(vehicle.year),
      capacityKg: vehicle.capacityKg === null ? "" : String(Number(vehicle.capacityKg)),
      status: vehicle.status,
      currentOdometer: String(vehicle.currentOdometer),
      purchaseDate: toDay(vehicle.purchaseDate),
      purchasePrice: vehicle.purchasePrice === null ? "" : String(Number(vehicle.purchasePrice)),
      notes: vehicle.notes ?? "",
    };
  }
  return {
    plateNumber: "",
    name: "",
    branchId: branches.length === 1 ? branches[0].id : "",
    driverId: "",
    brand: "",
    model: "",
    year: "",
    capacityKg: "",
    status: "ACTIVE",
    currentOdometer: "0",
    purchaseDate: "",
    purchasePrice: "",
    notes: "",
  };
}

export function isFormDirty(form, initialForm) {
  return Object.keys(initialForm).some((key) => form[key] !== initialForm[key]);
}

const isWholeNumber = (text) => /^\d+$/.test(text);

// Client checks (the server checks again). invalidDate = DateInput's flag of تاريخ الشراء. → { ok, errors }
export function validateForm(form, invalidDate) {
  const errors = {};
  const plate = form.plateNumber.trim();
  if (!plate) errors.plateNumber = "اكتب رقم اللوحة";
  else if (plate.length > PLATE_MAX) errors.plateNumber = `الحد الأقصى ${PLATE_MAX} حرف`;
  const name = form.name.trim();
  if (!name) errors.name = "اكتب اسم العربية أو نوعها";
  else if (name.length > NAME_MAX) errors.name = `الحد الأقصى ${NAME_MAX} حرف`;
  if (!form.branchId) errors.branchId = "اختر الفرع";
  if (form.brand.trim().length > BRAND_MAX) errors.brand = `الحد الأقصى ${BRAND_MAX} حرف`;
  if (form.model.trim().length > BRAND_MAX) errors.model = `الحد الأقصى ${BRAND_MAX} حرف`;
  const year = form.year.trim();
  if (year && (!isWholeNumber(year) || Number(year) < YEAR_MIN || Number(year) > YEAR_MAX)) {
    errors.year = `سنة الصنع من ${YEAR_MIN} لـ ${YEAR_MAX}`;
  }
  const capacityError = validateMoney(form.capacityKg, { min: 0 });
  if (capacityError) errors.capacityKg = capacityError;
  const odometer = form.currentOdometer.trim();
  if (!odometer) errors.currentOdometer = "اكتب العداد الحالي (0 لو جديدة)";
  else if (!isWholeNumber(odometer)) errors.currentOdometer = "العداد رقم صحيح (كيلومترات من غير كسور)";
  if (invalidDate) errors.purchaseDate = "تاريخ غير صحيح";
  const priceError = validateMoney(form.purchasePrice, { min: 0 });
  if (priceError) errors.purchasePrice = priceError;
  if (form.notes.trim().length > NOTES_MAX) errors.notes = `الحد الأقصى ${NOTES_MAX} حرف`;
  return { ok: Object.keys(errors).length === 0, errors };
}

// The value of each field as the API takes it; null = empty (an optional field).
function toValues(form) {
  const text = (value) => value.trim() || null;
  const number = (value) => (value.trim() === "" ? null : Number(value.trim()));
  return {
    plateNumber: form.plateNumber.trim(),
    name: form.name.trim(),
    branchId: form.branchId,
    driverId: form.driverId || null,
    brand: text(form.brand),
    model: text(form.model),
    year: number(form.year),
    capacityKg: number(form.capacityKg),
    status: form.status,
    currentOdometer: Number(form.currentOdometer.trim()),
    purchaseDate: form.purchaseDate || null,
    purchasePrice: number(form.purchasePrice),
    notes: text(form.notes),
  };
}

// POST: every filled field (an empty optional one is left out).
export function toVehicleBody(form) {
  const values = toValues(form);
  return Object.fromEntries(Object.entries(values).filter(([, value]) => value !== null));
}

// PATCH: ONLY what changed (vehicles.txt 4); an emptied optional field = null (null clears it). A branch change
// clears the driver in the form, so the same PATCH carries the new driver or "driverId": null (the server wants the
// driver of the NEW branch).
export function getChangedFields(form, initialForm) {
  const now = toValues(form);
  const before = toValues(initialForm);
  return Object.fromEntries(Object.entries(now).filter(([key, value]) => value !== before[key]));
}

// ---- Server errors (vehicles.txt "Suggested Arabic messages") ----

// The form fields a server error can point at.
export const FORM_FIELDS = [
  "plateNumber",
  "name",
  "branchId",
  "driverId",
  "brand",
  "model",
  "year",
  "capacityKg",
  "status",
  "currentOdometer",
  "purchaseDate",
  "purchasePrice",
  "notes",
];

const VEHICLE_ERRORS = {
  "ALREADY_EXISTS:plateNumber": "رقم اللوحة ده متسجل لعربية تانية",
  "BELONGS_TO_DELETED:plateNumber": "رقم اللوحة ده كان لعربية اتمسحت",
  "BAD_REQUEST:driverId": "السواق لازم يكون من نفس فرع العربية",
  "DOES_NOT_EXIST:driverId": "السواق غير موجود أو محذوف",
  "DOES_NOT_EXIST:branchId": "الفرع غير موجود أو محذوف",
  "FORBIDDEN:branchId": "مسموح لك بفرعك بس",
  // The 100th vehicle ever: the custody codes under 1106 have 2 digits (110601 … 110699).
  "BAD_REQUEST:parentId": "البرنامج وصل لأقصى عدد عربيات (99 عربية): بلّغ الدعم الفني",
  "VALIDATION_FAILED:plateNumber": `رقم اللوحة مطلوب، بحد أقصى ${PLATE_MAX} حرف`,
  "VALIDATION_FAILED:name": `الاسم مطلوب، بحد أقصى ${NAME_MAX} حرف`,
  "VALIDATION_FAILED:year": `سنة الصنع من ${YEAR_MIN} لـ ${YEAR_MAX}`,
  "VALIDATION_FAILED:capacityKg": "الحمولة رقم 0 أو أكبر، بحد أقصى رقمين عشريين",
  "VALIDATION_FAILED:currentOdometer": "العداد رقم صحيح 0 أو أكبر",
  "VALIDATION_FAILED:purchasePrice": "سعر الشراء رقم 0 أو أكبر، بحد أقصى رقمين عشريين",
};

// BAD_REQUEST field branchId (moving the van to another branch) has 3 meanings, told apart by the STABLE messages
// (vehicles.txt 4, CLAUDE.md §3 rule 9): stock on the van, a custody balance, an open day.
function branchChangeError(message) {
  const text = String(message);
  if (text.includes("still has stock")) return "العربية عليها بضاعة: فرّغها الأول قبل تغيير الفرع";
  if (text.includes("custody balance")) return "رصيد عهدة العربية مش صفر: سوّيه الأول قبل تغيير الفرع";
  if (text.includes("open day")) return "العربية عليها يومية مفتوحة: اقفلها أو امسحها الأول";
  return null;
}

// The Arabic message of a vehicle save error (this page's texts first, else the general one).
export function getVehicleErrorMessage(err) {
  const { code, field, message } = err?.response?.data || {};
  if (code === "BAD_REQUEST" && field === "branchId") {
    const text = branchChangeError(message);
    if (text) return text;
  }
  return VEHICLE_ERRORS[`${code}:${field}`] ?? getErrorMessage(err);
}

// The delete refusal "The vehicle has activity: set its status to INACTIVE instead" (400 BAD_REQUEST field id).
export function isVehicleInUse(err) {
  const { code, field } = err?.response?.data || {};
  return code === "BAD_REQUEST" && field === "id";
}

export const VEHICLE_IN_USE = "العربية عليها حركة: خلّي حالتها «متوقفة» بدل المسح";
