// The action buttons of a document's details page (إرسال، قبول، ترحيل، إلغاء، حذف، تعديل ...).
// The PAGE decides which actions the current status allows (the state machines in week2flow §6) and passes
// only those. Presentational: never calls the API itself.
//
// Usage:
//   <DocumentActions
//     actions={[
//       { key: "edit", label: "تعديل", icon: Pencil, variant: "secondary", to: `/purchase-quotations/${id}/edit` },
//       {
//         key: "send", label: "إرسال", icon: Send, variant: "primary",
//         onClick: () => changeStatus("SENT"),          // may return a promise
//         confirm: { title: "إرسال العرض", message: "...", confirmLabel: "إرسال العرض", confirmVariant: "primary" },
//       },
//     ]}
//   />
// - to:      a link (opens another page) — no confirmation.
// - onClick: with `confirm` it runs after the ConfirmDialog (confirmVariant default "danger" = red;
//   confirm.cancelLabel default "إلغاء", e.g. "رجوع" when the action itself is called "إلغاء الفاتورة").
//   While a returned promise runs, EVERY button is disabled (links too) and the dialog's button shows loading;
//   the dialog closes when it ends. The page catches and shows its own errors (onClick should not throw).
// - disabled + title: the button stays visible but can't be used; `title` says why (a tooltip on a wrapper,
//   because a disabled button shows no tooltip in every browser), e.g. "عليها مرتجع مُرحّل، ألغِ المرتجع أولًا".
// - permission: "sales-invoices.post" (one key) or permissions: ["…", "…"] (ALL needed, e.g. تحويل لفاتورة):
//   without it the action is NOT shown at all (week5flow §6.6). Hidden = no permission; disabled = the status /
//   data forbids it now. A `to` action is also hidden when its page is refused (Button's own rule).
// Icon colors (prompt 103): the icon is 18 px (Button) and, on a button that is not solid (secondary / ghost /
// danger-ghost), drawn in its ACTION color by the action's key (utils/actionColors.js: edit blue, delete / cancel /
// reject red, post / accept / deliver / close green, convert emerald, others slate). A solid button (primary /
// danger) keeps a white icon: the button itself is the color.
import { useState } from "react";
import useSessionUser from "../../hooks/useSessionUser";
import { ACTION_ICON_COLOR, DOCUMENT_ACTION_TONES } from "../../utils/actionColors";
import { hasPermission } from "../../utils/permissions";
import Button from "../ui/Button";
import ConfirmDialog from "../ui/ConfirmDialog";

const SOLID_VARIANTS = ["primary", "danger"];

// The icon's color class: none on a solid button, else the action's color.
function iconColorClass(action) {
  if (SOLID_VARIANTS.includes(action.variant ?? "primary")) return undefined;
  return ACTION_ICON_COLOR[DOCUMENT_ACTION_TONES[action.key] ?? "neutral"];
}

// May the session user use this action? (its permission / permissions)
function isAllowed(user, action) {
  const keys = action.permissions ?? (action.permission ? [action.permission] : []);
  return keys.every((key) => hasPermission(user, key));
}

function DocumentActions({ actions: allActions }) {
  const user = useSessionUser();
  const actions = allActions.filter((action) => isAllowed(user, action));
  const [runningKey, setRunningKey] = useState(null);
  const [pending, setPending] = useState(null); // the action waiting for its confirmation
  const busy = runningKey !== null;

  async function run(action) {
    setRunningKey(action.key);
    try {
      await action.onClick();
    } finally {
      setRunningKey(null);
      setPending(null);
    }
  }

  function handleClick(action) {
    if (action.confirm) setPending(action);
    else run(action);
  }

  if (actions.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {actions.map((action) => {
        const Icon = action.icon;
        const content = (
          <>
            {Icon && <Icon size={18} className={iconColorClass(action)} />}
            {action.label}
          </>
        );
        if (action.disabled) {
          return (
            <span key={action.key} title={action.title}>
              <Button variant={action.variant} disabled>
                {content}
              </Button>
            </span>
          );
        }
        // A link can't be disabled: while an action runs it becomes a disabled button.
        if (action.to && !busy) {
          return (
            <Button key={action.key} variant={action.variant} to={action.to}>
              {content}
            </Button>
          );
        }
        return (
          <Button
            key={action.key}
            variant={action.variant}
            disabled={busy}
            loading={runningKey === action.key && !action.confirm}
            onClick={() => handleClick(action)}
          >
            {content}
          </Button>
        );
      })}

      <ConfirmDialog
        open={Boolean(pending)}
        title={pending?.confirm.title}
        message={pending?.confirm.message}
        confirmLabel={pending?.confirm.confirmLabel}
        confirmVariant={pending?.confirm.confirmVariant ?? "danger"}
        cancelLabel={pending?.confirm.cancelLabel ?? "إلغاء"}
        onConfirm={() => run(pending)}
        onCancel={() => setPending(null)}
        loading={busy}
      />
    </div>
  );
}

export default DocumentActions;
