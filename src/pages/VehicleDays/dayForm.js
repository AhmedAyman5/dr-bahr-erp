// Plain functions of the vehicle day pages (no React, no API): the open / edit forms, the close dialog (its checks and
// the live shortage), the cash box list without the custodies, small readers of the summary and the server errors.
// Docs: ../backend/doc/week7/vehicle-days.txt ("Fields", the errors, "Suggested Arabic messages"), week7flow §11.4,
// FRONTEND_WEEK7_READ_FIRST 0.16.
//
// The open form:  { vehicleId, dayDate, driverId, odometerStart, notes }   (typed text for the km)
// The edit form:  { driverId, odometerStart, notes }                       (vehicle / date never change)
// The close form: { handedAmount, goodsShortageAmount, cashAccountId, odometerEnd }
import { isVehicleCustody } from "../../utils/accounts";
import { todayDay } from "../../utils/dates";
import { getErrorMessage } from "../../utils/errors";
import { formatMoney } from "../../utils/format";
import { validateMoney } from "../../utils/money";

export const NOTES_MAX = 500;
const MAX_KM = 9999999;
const KM_ERROR = "رقم صحيح من غير كسور (كيلومترات)";
const END_KM_ERROR = "عداد آخر اليوم لازم يكون أكبر من أو يساوي عداد أول اليوم";

const kmText = (value) => (value === null || value === undefined ? "" : String(value));

// "" when the text is empty or a whole number of km (0 … 9,999,999).
function kmError(text) {
  const value = String(text ?? "").trim();
  if (!value) return "";
  return /^\d+$/.test(value) && Number(value) <= MAX_KM ? "" : KM_ERROR;
}

// "910.00" → 91000 (integer cents: no float drift in the live shortage).
export function toCents(value) {
  return Math.round(Number(value) * 100);
}

// ---- Open (الصبح) ----

export function getOpenForm() {
  return { vehicleId: "", dayDate: todayDay(), driverId: "", odometerStart: "", notes: "" };
}

// The vehicles dropdown: "<plate> — <name>", the branch under it, found by its code too.
export function vehicleOptions(vehicles) {
  return vehicles.map((vehicle) => ({
    value: vehicle.id,
    label: `${vehicle.plateNumber} — ${vehicle.name}`,
    sub: vehicle.branch?.name ?? "",
    keywords: vehicle.code,
  }));
}

// Choosing a vehicle pre-fills its driver and its odometer (week7flow §8).
export function prefillFromVehicle(form, vehicle) {
  return {
    ...form,
    vehicleId: vehicle?.id ?? "",
    driverId: vehicle?.driverId ?? "",
    odometerStart: vehicle ? kmText(vehicle.currentOdometer) : "",
  };
}

// invalidDate = DateInput's flag; needsDriver = the vehicle has no driver and the user may pick one. → { ok, errors }
export function validateOpenForm(form, { invalidDate, needsDriver }) {
  const errors = {};
  if (!form.vehicleId) errors.vehicleId = "اختر العربية";
  if (invalidDate) errors.dayDate = "تاريخ غير صحيح";
  else if (!form.dayDate) errors.dayDate = "اكتب تاريخ اليومية";
  if (needsDriver && !form.driverId) errors.driverId = "العربية مالهاش سواق: اختر السواق";
  const startError = kmError(form.odometerStart);
  if (startError) errors.odometerStart = startError;
  if (form.notes.trim().length > NOTES_MAX) errors.notes = `الحد الأقصى ${NOTES_MAX} حرف`;
  return { ok: Object.keys(errors).length === 0, errors };
}

// ---- Edit (تعديل, DRAFT) ----

export function getEditForm(day) {
  return { driverId: day.driverId ?? "", odometerStart: kmText(day.odometerStart), notes: day.notes ?? "" };
}

export function validateEditForm(form) {
  const errors = {};
  if (!form.driverId) errors.driverId = "اختر السواق";
  const startError = kmError(form.odometerStart);
  if (startError) errors.odometerStart = startError;
  if (form.notes.trim().length > NOTES_MAX) errors.notes = `الحد الأقصى ${NOTES_MAX} حرف`;
  return { ok: Object.keys(errors).length === 0, errors };
}

// The PATCH body: the changed fields only. An emptied odometer / notes = null (null clears them); driverId only when
// the user may pick it (never null: the server refuses it).
export function getEditChanges(form, initial, canPickDriver) {
  const changes = {};
  if (canPickDriver && form.driverId !== initial.driverId) changes.driverId = form.driverId;
  if (form.odometerStart.trim() !== initial.odometerStart) {
    changes.odometerStart = form.odometerStart.trim() === "" ? null : Number(form.odometerStart.trim());
  }
  if (form.notes.trim() !== initial.notes.trim()) changes.notes = form.notes.trim() || null;
  return changes;
}

// ---- Close (آخر اليوم) ----

// The expected amount of a DRAFT day = the live custody balance (the stored expectedAmount once closed).
export function getExpected(day) {
  return day.summary?.custody?.expected ?? "0.00";
}

// expected < 0: the driver paid from his own pocket → handed is 0 and locked (the cash box pays him back).
export function isNegativeCustody(day) {
  return toCents(getExpected(day)) < 0;
}

// Did the day's stock count find a difference? (only then «عجز بضاعة على السواق» is offered)
export function hasCountDifferences(summary) {
  return (summary?.counts ?? []).some((count) => count.lines.length > 0);
}

// Starting values: what was saved on the day (a close that failed after its PATCH keeps the typed numbers).
export function getCloseForm(day) {
  const negative = isNegativeCustody(day);
  const saved = (value) => (value === null || value === undefined ? "" : String(Number(value)));
  return {
    handedAmount: negative ? "0" : saved(day.handedAmount),
    goodsShortageAmount: Number(day.goodsShortageAmount) > 0 ? saved(day.goodsShortageAmount) : "0",
    cashAccountId: day.cashAccountId ?? "",
    odometerEnd: kmText(day.odometerEnd),
  };
}

// The live «العجز / الزيادة» = expected − handed. → null while handed is not a valid amount, else
// { cents, text, kind: "shortage" | "excess" | "even" }.
export function getShortagePreview(expected, handedText) {
  const handed = String(handedText ?? "").trim();
  if (!handed || validateMoney(handed, { min: 0 })) return null;
  const cents = toCents(expected) - toCents(handed);
  const text = formatMoney(Math.abs(cents) / 100);
  if (cents > 0) return { cents, text, kind: "shortage" };
  if (cents < 0) return { cents, text, kind: "excess" };
  return { cents, text, kind: "even" };
}

// odometerStart = the day's (a number or null). → { ok, errors }
export function validateCloseForm(form, { odometerStart, negative }) {
  const errors = {};
  const handed = form.handedAmount.trim();
  if (!handed) errors.handedAmount = "اكتب المبلغ اللي السواق سلّمه (لو مسلّمش حاجة اكتب 0)";
  else if (validateMoney(handed, { min: 0 })) errors.handedAmount = "مبلغ صحيح، صفر أو أكتر، وبحد أقصى رقمين عشريين";
  else if (negative && Number(handed) !== 0) errors.handedAmount = "العهدة بالسالب: المبلغ لازم يكون صفر";
  const goods = form.goodsShortageAmount.trim();
  if (goods && validateMoney(goods, { min: 0 })) errors.goodsShortageAmount = "مبلغ صحيح، صفر أو أكتر، وبحد أقصى رقمين عشريين";
  const endError = kmError(form.odometerEnd);
  if (endError) errors.odometerEnd = endError;
  else if (form.odometerEnd.trim() && odometerStart !== null && Number(form.odometerEnd) < odometerStart) {
    errors.odometerEnd = END_KM_ERROR;
  }
  return { ok: Object.keys(errors).length === 0, errors };
}

// «الخزنة اللي استلمت»: GET /accounts/cash WITHOUT every vehicle's custody (FRONTEND_WEEK7_READ_FIRST 0.16: the server
// refuses ANY custody; they all sit under acc-1106 عهد العربيات).
export function receivingBoxOptions(cashAccounts) {
  return cashAccounts
    .filter((account) => !isVehicleCustody(account))
    .map((account) => ({ value: account.id, label: `${account.code} — ${account.name}` }));
}

// ---- Server errors (texts of THIS page: vehicle-days.txt "Suggested Arabic messages") ----

export const DAY_NOT_FOUND = "اليومية غير موجودة أو محذوفة";
export const DELIVERY_ERROR = "الفاتورة لازم تكون مترحّلة ومن نفس الفرع ومتسلمتش قبل كده";

const DAY_ERRORS = {
  "BAD_REQUEST:dayDate": "العربية ليها يومية في التاريخ ده، أو يومية مقفولة في تاريخ بعده",
  "BAD_REQUEST:vehicleId": "العربية مش شغالة، أو عندها يومية لسه مفتوحة",
  "FORBIDDEN:vehicleId": "العربية دي مش في فرعك",
  "BAD_REQUEST:driverId": "اختر سواق من نفس فرع العربية",
  "DOES_NOT_EXIST:driverId": "السواق غير موجود أو محذوف",
  "DOES_NOT_EXIST:vehicleId": "العربية غير موجودة أو محذوفة",
  "BAD_REQUEST:odometerEnd": END_KM_ERROR,
  "BAD_REQUEST:handedAmount": "اكتب المبلغ اللي السواق سلّمه (لو العهدة بالسالب لازم يكون صفر)",
  "BAD_REQUEST:cashAccountId": "اختر خزنة أو بنك، مش عهدة عربية",
  "DOES_NOT_EXIST:cashAccountId": "الخزنة أو البنك غير موجود أو محذوف",
  "BAD_REQUEST:id": "ألغي آخر يومية مقفولة للعربية الأول",
};

// The Arabic message of an open / save / action error. deliveries (optional) = the list that was SENT with a PUT:
// "deliveries.N.salesInvoiceId" names its invoice.
export function getDayErrorMessage(err, deliveries = []) {
  const { code, field } = err?.response?.data || {};
  if (code === "INVALID_STATUS") return "لا يمكن تنفيذ العملية على يومية بهذه الحالة: حدّث الصفحة";
  if (code === "NOT_FOUND") return DAY_NOT_FOUND;
  const match = /^deliveries\.(\d+)\.salesInvoiceId$/.exec(field ?? "");
  if (match) {
    const sent = deliveries[Number(match[1])];
    return sent?.code ? `${sent.code}: ${DELIVERY_ERROR}` : DELIVERY_ERROR;
  }
  return DAY_ERRORS[`${code}:${field}`] ?? getErrorMessage(err);
}
