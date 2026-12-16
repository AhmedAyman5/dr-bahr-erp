// Color theme (الألوان) of the whole app — chosen in the Header («المظهر», AppearanceMenu).
//
// How it works: it sets data-theme="<id>" on <html>. The colors themselves are CSS tokens in index.css
// (bg-surface, bg-chrome, bg-primary, …): each theme overrides them under @media screen, so the PRINT never changes.
// Components never test the theme for a color: they use the tokens. The one exception is `darkChrome` (the Sidebar
// picks the light or the solid shade of its section icons, utils/sectionColors.js).
//
// Like حجم الخط (utils/fontSize.js) it is a device setting: saved in localStorage (key "ui.theme"), kept on logout,
// not sent to the backend. main.jsx applies it BEFORE the first render, so the page never flashes in another color.
//
// Usage:
//   applyTheme(getTheme()); // main.jsx, once at start
//   setTheme("onyx");       // the «المظهر» menu: apply + save
//   const theme = useTheme(); // hooks/useTheme: the applied theme object (re-renders when it changes)

const STORAGE_KEY = "ui.theme";
const DEFAULT_THEME = "royal";

// preview = the colors of the small card in «المظهر» (chrome strip, page gradient, active pill dot): plain hex,
// because every card shows ITS theme whatever the current one is.
export const THEMES = [
  {
    id: "royal",
    label: "أزرق ملكي",
    darkChrome: true,
    preview: { chrome: "#0F1E3D", page: "#BFD3F2", pageEnd: "#D6E3F7", active: "#1E5BD7", surface: "#EEF4FD" },
  },
  {
    id: "onyx",
    label: "أسود وذهبي",
    darkChrome: true,
    preview: { chrome: "#141210", page: "#E3D2A8", pageEnd: "#F0E5C9", active: "#C9A227", surface: "#FAF4E6" },
  },
  {
    id: "burgundy",
    label: "برجاندي وبرتقالي",
    darkChrome: true,
    preview: { chrome: "#3B0D1C", page: "#F2C9B6", pageEnd: "#F9E0D4", active: "#E9845A", surface: "#FFF3EC" },
  },
  {
    id: "midnight",
    label: "بنفسجي ليلي",
    darkChrome: true,
    preview: { chrome: "#1E1B4B", page: "#D6CAF3", pageEnd: "#F2DCD6", active: "#5B3FD6", surface: "#F5F1FE" },
  },
  {
    id: "petrol",
    label: "بترولي ورملي",
    darkChrome: true,
    preview: { chrome: "#0A2A31", page: "#BCDDE0", pageEnd: "#D8EBED", active: "#0E6E7E", surface: "#EEF7F7" },
  },
  {
    id: "classic",
    label: "فاتح كلاسيك",
    darkChrome: false,
    preview: { chrome: "#FFFFFF", page: "#F8FAFC", pageEnd: "#F8FAFC", active: "#2563EB", surface: "#FFFFFF" },
  },
];

function findTheme(id) {
  return THEMES.find((theme) => theme.id === id);
}

// The theme on screen now (a THEMES object: the same object until it changes, as useSyncExternalStore needs).
let applied = findTheme(DEFAULT_THEME);
const listeners = new Set();

// The saved choice ("royal", "onyx", …). Nothing saved, an unknown value or no storage → "royal".
export function getTheme() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return findTheme(saved) ? saved : DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME;
  }
}

// The applied theme object (hooks/useTheme reads it).
export function getAppliedTheme() {
  return applied;
}

export function subscribeTheme(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// Sets data-theme on <html> (an unknown id → royal) and tells the screens that read it (the Sidebar, the menu).
export function applyTheme(id) {
  applied = findTheme(id) ?? findTheme(DEFAULT_THEME);
  document.documentElement.dataset.theme = applied.id;
  listeners.forEach((listener) => listener());
}

// Applies the new theme and saves it for the next visit.
export function setTheme(id) {
  applyTheme(id);
  try {
    localStorage.setItem(STORAGE_KEY, id);
  } catch {
    // Storage blocked or full: the theme still works until the page is reloaded.
  }
}
