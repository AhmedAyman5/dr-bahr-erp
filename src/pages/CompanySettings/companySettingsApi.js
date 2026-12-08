// All backend calls of the company settings screen (إعدادات الشركة). Docs: ../backend/doc/week5/settings.txt.
// ONE row for the whole company: no create, no delete. GET = any logged-in user, PATCH = settings.manage.
// (Other screens read the settings through services/companySettings.js, cached for the page load.)
import api from "../../services/api";

// GET /settings → { id: "company", companyName, companyNameEn, logo, phone, email, address, taxNumber,
// commercialRecord, defaultTaxPercent ("14"), invoiceFooter, etaActivityCode, updatedAt, updatedBy }.
// A fresh request (not the cache): this screen shows what is saved now.
export async function getSettings() {
  const response = await api.get("/settings");
  return response.data.data;
}

// The PATCH body: ONLY the changed fields (settingsForm.js getChangedFields). An emptied optional text → null
// (null clears it); companyName is trimmed and never null (the form requires it); defaultTaxPercent is a number;
// logo = the data URL, or null to remove it.
export function toSettingsBody(form, changedFields) {
  const body = {};
  for (const field of changedFields) {
    if (field === "defaultTaxPercent") body.defaultTaxPercent = Number(form.defaultTaxPercent);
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
