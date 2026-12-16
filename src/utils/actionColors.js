// The color of an ACTION's icon (prompt 103): row actions (icon-only Buttons in a table) and the details buttons
// (DocumentActions). The color says what the action does, the same on every page:
//   view  عرض / التفاصيل      → the theme's primary
//   edit  تعديل / تسوية / تجديد → blue-600
//   danger حذف / إزالة / إلغاء / مسح → red-600
//   post  ترحيل / تأكيد       → green-700 (green-600 is under 3:1 on the tinted surfaces)
//   convert تحويل لفاتورة     → the sales emerald (#047857 = emerald-700)
//   neutral everything else (كشف حساب، السجل، كارت الصنف، طباعة، Excel، القيد، الوحدات …) → slate-600
// Status / alert colors are NOT here (StatusBadge, Alert): an action color never means "posted" or "cancelled".
//
// Usage (components/ui/Button does it by itself for icon-only ghost buttons, from their title / aria-label):
//   actionToneOf("حذف البند") → "danger" · ACTION_ICON_BUTTON.danger → the round tinted classes
//   DOCUMENT_ACTION_TONES.post → "post" (DocumentActions: by the action's key)

// Icon-only buttons: a round target, the icon in the action color on a soft tint of it (stronger on hover).
// The class strings are written out in full: Tailwind only builds classes it finds as plain text.
export const ACTION_ICON_BUTTON = {
  view: "text-primary bg-primary/8 hover:bg-primary/15 focus-visible:ring-primary/40",
  edit: "text-blue-600 bg-blue-600/8 hover:bg-blue-600/15 focus-visible:ring-blue-600/40",
  danger: "text-red-600 bg-red-600/8 hover:bg-red-600/15 focus-visible:ring-red-600/40",
  post: "text-green-700 bg-green-700/8 hover:bg-green-700/15 focus-visible:ring-green-700/40",
  convert: "text-emerald-700 bg-emerald-700/8 hover:bg-emerald-700/15 focus-visible:ring-emerald-700/40",
  neutral: "text-slate-600 bg-slate-600/8 hover:bg-slate-600/15 focus-visible:ring-primary/40",
};

// The icon color alone (a labeled button that is not solid: secondary / ghost / danger-ghost).
export const ACTION_ICON_COLOR = {
  view: "text-primary",
  edit: "text-blue-600",
  danger: "text-red-600",
  post: "text-green-700",
  convert: "text-emerald-700",
  neutral: "text-slate-600",
};

// The first words of a title / aria-label → the tone (checked in this order: "تحويل لفاتورة" before anything else).
const WORD_TONES = [
  ["تحويل لفاتورة", "convert"],
  ["عرض", "view"],
  ["التفاصيل", "view"],
  ["تعديل", "edit"],
  ["تسوية", "edit"],
  ["تجديد", "edit"],
  ["حذف", "danger"],
  ["إزالة", "danger"],
  ["إلغاء", "danger"],
  ["مسح", "danger"],
  ["ترحيل", "post"],
  ["تأكيد", "post"],
];

// The tone of an icon-only button from its label ("عرض PI-2026-000001" → "view"); anything else → "neutral".
export function actionToneOf(label) {
  const text = typeof label === "string" ? label.trim() : "";
  const found = WORD_TONES.find(([word]) => text.startsWith(word));
  return found ? found[1] : "neutral";
}

// DocumentActions: the tone of an action by its key (the <x>Actions.js files). A missing key → neutral.
export const DOCUMENT_ACTION_TONES = {
  edit: "edit",
  delete: "danger",
  cancel: "danger",
  reject: "danger",
  post: "post",
  accept: "post",
  deliver: "post",
  close: "post",
  convert: "convert",
};
