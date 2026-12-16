// Usage:
//   <Button onClick={save}>حفظ</Button>
//   <Button variant="secondary" onClick={close}>إلغاء</Button>
//   <Button variant="danger" loading={deleting}>حذف الفرع</Button>
//   <Button type="submit"><Plus size={18} /> إضافة</Button>
//   An icon-only button: ALWAYS size="icon" + an Arabic title and aria-label:
//   <Button variant="danger-ghost" size="icon" title="حذف" aria-label="حذف الفرع"><Trash2 size={16} /></Button>
// Icons (prompt 103): every svg right inside a md / icon button is drawn 18 px (1.125rem), whatever size it was given.
//   <Button to="/item-card?product=p1&inventory=w1" variant="ghost" size="icon" title="كارت الصنف" aria-label="كارت الصنف">
//     <ClipboardList size={16} />
//   </Button>
// size (the padding — it comes ONLY from here, never override it with className px-* / py-*):
//   md   (default) px-4 py-2 → a normal button with text
//   sm   px-3 py-2           → a compact text button (Pagination's السابق / التالي)
//   icon p-1.5               → a square button whose only child is an icon (30 × 30 with an 18 px icon)
// to: opens another page → a real link (react-router Link) that looks like a button
//     (middle-click / new tab work). A link has no disabled / loading state.
//     Week 5: a link to a page the session user may NOT open (routes/pagePermissions.js canOpenPage, the "?…"
//     part ignored) renders NOTHING — no permission check is needed around it ("تعديل", "عمل مرتجع", "كشف حساب",
//     "سند قبض", "إضافة …", "عرض القيد", "كارت الصنف" ...). The parent must look right without it.
// variants:
//   primary      → main / safe action (blue)
//   secondary    → neutral / cancel (white with border)
//   danger       → confirm a destructive action (solid red)
//   danger-ghost → destructive action that should not be a red block (logout, delete icons in tables)
//   ghost        → quiet neutral action
// tone (icon-only ghost / danger-ghost buttons, prompt 103): a ROUND target, the icon in the action's color on a soft
//   tint of it (utils/actionColors.js). Found by itself: danger-ghost → "danger"; ghost → from the aria-label (else
//   the title): عرض / التفاصيل primary · تعديل / تسوية / تجديد blue · حذف / إزالة / إلغاء red · ترحيل green ·
//   تحويل لفاتورة emerald · anything else slate. tone="view" | "edit" | … forces one; tone="plain" = the plain ghost.
import { Link } from "react-router-dom";
import { Loader2 } from "lucide-react";
import useSessionUser from "../../hooks/useSessionUser";
import { canOpenPage } from "../../routes/pagePermissions";
import { ACTION_ICON_BUTTON, actionToneOf } from "../../utils/actionColors";

const VARIANT_CLASSES = {
  primary: "bg-primary text-white hover:bg-primary-hover focus-visible:ring-primary/40",
  secondary:
    "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 focus-visible:ring-primary/40",
  danger: "bg-red-600 text-white hover:bg-red-700 focus-visible:ring-red-600/40",
  // red-800: the labeled one sits right on the page gradient too (a details header): ≥ 4.5:1 there (prompt 103).
  "danger-ghost": "text-red-800 hover:bg-red-50 hover:text-red-900 focus-visible:ring-red-600/40",
  ghost: "text-slate-600 hover:bg-slate-100 focus-visible:ring-primary/40",
};

// The padding of each size. Not in the base classes: a className can't fight it (Tailwind's CSS order, not the
// order in the class string, decides which of two px-* classes wins).
// The icon size (18 px) comes with the size too: sm buttons (Pagination, a card's link) keep the icon they get.
const SIZE_CLASSES = {
  md: "px-4 py-2 [&>svg]:size-4.5 [&>svg]:shrink-0",
  sm: "px-3 py-2",
  icon: "p-1.5 [&>svg]:size-4.5 [&>svg]:shrink-0",
};

// The tone of an icon-only button (null = the variant's own look). See "tone" above.
function getTone({ size, variant, tone, label }) {
  if (size !== "icon" || tone === "plain") return null;
  if (tone) return tone;
  if (variant === "danger-ghost") return "danger";
  if (variant === "ghost") return actionToneOf(label);
  return null;
}

// A link button, shown only when the session user may open its page.
function LinkButton({ to, children, ...rest }) {
  const user = useSessionUser();
  if (!canOpenPage(user, to)) return null;
  return (
    <Link to={to} {...rest}>
      {children}
    </Link>
  );
}

function Button({
  children,
  variant = "primary",
  size = "md",
  type = "button",
  loading = false,
  disabled = false,
  className = "",
  to,
  tone,
  ...rest
}) {
  const actionTone = getTone({ size, variant, tone, label: rest["aria-label"] ?? rest.title });
  const colorClasses = actionTone ? `rounded-full ${ACTION_ICON_BUTTON[actionTone] ?? ACTION_ICON_BUTTON.neutral}` : `rounded-lg ${VARIANT_CLASSES[variant]}`;
  const classes = `inline-flex items-center justify-center gap-2 ${SIZE_CLASSES[size]} text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-offset-1 disabled:opacity-60 ${colorClasses} ${className}`;

  if (to) {
    return (
      <LinkButton to={to} className={classes} {...rest}>
        {children}
      </LinkButton>
    );
  }

  return (
    <button type={type} disabled={disabled || loading} className={classes} {...rest}>
      {loading && <Loader2 size={16} className="animate-spin" />}
      {children}
    </button>
  );
}

export default Button;
