// All backend calls of the company settings screen (إعدادات الشركة). Docs: ../backend/doc/week5/settings.txt.
// ONE row for the whole company: no create, no delete. GET = any logged-in user, PATCH = settings.manage.
// (Other screens read the settings through services/companySettings.js, cached for the page load.)
import api from "../../services/api";

// GET /settings → { id: "company", companyName, companyNameEn, logo, phone, email, address, taxNumber,
// commercialRecord, defaultTaxPercent ("14"), invoiceFooter, etaActivityCode, updatedAt, updatedBy } + Week 11
// payrollDayDivisor (30, a number), workHoursPerDay ("8"), overtimeMultiplier ("1.5").
// A fresh request (not the cache): this screen shows what is saved now.
export async function getSettings() {
  const response = await api.get("/settings");
  return response.data.data;
}

// The newest audit line of the settings (Mazen's Week 5 answer 5): GET /audit-logs (audit.view, newest first)
// → { username, createdAt, ... } or null. Only its username is shown ("آخر تعديل: … بواسطة <username>").
export async function getLastSettingsChange() {
  const response = await api.get("/audit-logs", { params: { entityType: "CompanySetting", page: 1, pageSize: 1 } });
  return response.data.data.items[0] ?? null;
}

// The PATCH body: ONLY the changed fields (settingsForm.js getChangedFields). An emptied optional text → null
// (null clears it); companyName is trimmed and never null (the form requires it); defaultTaxPercent and the 3 payroll
// settings are numbers (never null: 400); logo = the data URL, or null to remove it.
const NUMBER_FIELDS = ["defaultTaxPercent", "payrollDayDivisor", "workHoursPerDay", "overtimeMultiplier"];
function toSettingsBody(form, changedFields) {
  const body = {};
  for (const field of changedFields) {
    if (NUMBER_FIELDS.includes(field)) body[field] = Number(String(form[field]).trim());
    else if (field === "logo") body.logo = form.logo || null;
    else if (field === "companyName") body.companyName = form.companyName.trim();
    else body[field] = form[field].trim() || null;
  }
  return body;
}

// PATCH /settings → the saved row.
export async function updateSettings(form, changedFields) {
  const response = await api.patch("/settings", toSettingsBody(form, changedFields));
  return response.data.data;
}
