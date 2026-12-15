// The brand the app shows (Sidebar, login page, browser tab): the program is AXON, sold to companies; each company's
// own name / logo come from the company settings (GET /settings companyName, logo: services/companySettings calls
// setBrandFromSettings whenever the settings load or are saved, so the Sidebar and the tab follow at once).
//
// The last brand this browser saw is kept in localStorage ("brand": { name, logo }), so the login page (no session,
// no settings yet) and the first paint of a page load show the company and not a flash of AXON. Logout keeps it.
// No name → "AXON", no logo → the AXON mark.
//
// Usage:
//   const brand = useBrand();          // hooks/useBrand: { name, logo, title } (re-renders when it changes)
//   setBrandFromSettings(settings);    // services/companySettings only
//   installBrandTitle();               // main.jsx, once: the tab title + the PDF file name while printing
//
// Printing: while the browser prints, document.title = the printed page's own name (data-print-title of PrintSheet /
// PrintHeader, e.g. "فاتورة بيع SI-2026-000005"): the browser offers it as the PDF file name. Restored after.
import axonMark from "../assets/axon-mark.png";

export const APP_NAME = "AXON";
export const APP_TAGLINE = "برنامج إدارة الموارد";
const STORAGE_KEY = "brand";

// Only a text name and an embedded picture (the settings' logo is a data URL; the app never loads an outside URL).
function cleanBrand(value) {
  const name = typeof value?.name === "string" ? value.name.trim() : "";
  const logo = typeof value?.logo === "string" && value.logo.startsWith("data:image/") ? value.logo : "";
  return { name, logo };
}

function readSavedBrand() {
  try {
    const text = localStorage.getItem(STORAGE_KEY);
    return cleanBrand(text ? JSON.parse(text) : null);
  } catch {
    return cleanBrand(null);
  }
}

function saveBrand(brand) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(brand));
  } catch {
    // Storage full or blocked: the brand still shows, it is just not remembered for the login page.
  }
}

// What the screens show: the company's name / logo, else AXON's.
function toView({ name, logo }) {
  const shownName = name || APP_NAME;
  return { name: shownName, logo: logo || axonMark, title: `${shownName} - ${APP_TAGLINE}` };
}

let saved = readSavedBrand();
let current = toView(saved); // the same object until the brand changes (useSyncExternalStore needs that)
const listeners = new Set();

export function getBrand() {
  return current;
}

export function subscribeBrand(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// The settings row (loaded or just saved) → the brand. Saved every time (so the login page sees the newest one).
export function setBrandFromSettings(settings) {
  const next = cleanBrand({ name: settings?.companyName, logo: settings?.logo });
  saveBrand(next);
  if (next.name === saved.name && next.logo === saved.logo) return;
  saved = next;
  current = toView(next);
  document.title = current.title;
  listeners.forEach((listener) => listener());
}

// The name of what is printed: the first data-print-title on the page (a document sheet or a report header).
function printTitle() {
  return document.querySelector("[data-print-title]")?.getAttribute("data-print-title") || "";
}

export function installBrandTitle() {
  document.title = current.title;
  window.addEventListener("beforeprint", () => {
    const title = printTitle();
    if (title) document.title = title;
  });
  window.addEventListener("afterprint", () => {
    document.title = current.title;
  });
}
