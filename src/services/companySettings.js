// The company settings (إعدادات الشركة, GET /settings: any logged-in user, no permission), read ONCE per page load
// and shared by every caller (one request, even when several forms ask at the same time).
// Docs: ../backend/doc/week5/settings.txt, FRONTEND_WEEK5_READ_FIRST PART 7.
//
// Usage:
//   const tax = await getDefaultTaxText();         // "14": the rate of a NEW product (Week 9, Products only: the
//                                                  // documents take each line's rate from its product); "0" on a failure
//   const settings = await getCompanySettings();   // the whole row (the report PrintHeader); a failure THROWS
//   setCompanySettingsCache(saved);                // pages/CompanySettings after a save (or a fresh GET)
//
// The cache belongs to the session's token: after a logout / another login (clearSession, a new token) the next
// call asks the server again. A failed request is not kept: the next caller tries again.
// Every loaded / saved row also sets the brand (services/brand.js: the Sidebar's name + logo, the tab title).
import api from "./api";
import { setBrandFromSettings } from "./brand";
import { getToken } from "./session";

let cached = null; // { token, promise }

// The settings row { companyName, logo, defaultTaxPercent: "14", ... }: the cached promise, or ONE new request.
export function getCompanySettings() {
  const token = getToken();
  if (cached && cached.token === token) return cached.promise;

  const promise = api.get("/settings").then((response) => {
    setBrandFromSettings(response.data.data);
    return response.data.data;
  });
  cached = { token, promise };
  promise.catch(() => {
    if (cached?.promise === promise) cached = null;
  });
  return promise;
}

export function setCompanySettingsCache(settings) {
  cached = { token: getToken(), promise: Promise.resolve(settings) };
  setBrandFromSettings(settings);
}

// The default tax as the text of a tax input: "14" (never "14.00"). Never throws: the settings can't be read →
// "0" (a new form is never blocked by the settings).
export async function getDefaultTaxText() {
  try {
    const settings = await getCompanySettings();
    const value = Number(settings?.defaultTaxPercent);
    return Number.isFinite(value) && value >= 0 ? String(value) : "0";
  } catch {
    return "0";
  }
}
