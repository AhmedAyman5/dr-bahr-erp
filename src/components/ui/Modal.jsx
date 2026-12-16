// Usage (simple dialog):
//   <Modal
//     open={isOpen}
//     title="تفاصيل"
//     onClose={() => setIsOpen(false)}
//     footer={<Button variant="secondary" onClick={() => setIsOpen(false)}>إغلاق</Button>}
//   >
//     ...content...
//   </Modal>
//
// Usage (form with unsaved-changes protection):
//   <Modal
//     open
//     title="إضافة فرع"
//     onClose={onClose}
//     dirty={isDirty}              // true when the user changed something
//     cancelLabel="إلغاء"          // Modal renders the cancel button itself (after the footer)
//     closeDisabled={saving}       // X / إلغاء / Escape do nothing while saving
//     footer={<Button type="submit" form="branch-form">حفظ</Button>}
//   >
//     <form id="branch-form" onSubmit={handleSubmit}>...</form>
//   </Modal>
//
// Usage (list + form inside ONE modal, e.g. pages/Products/components/ProductUnitsModal):
//   the cancel button goes back to the list instead of closing: pass onCancel.
//   <Modal open title="..." onClose={onClose} dirty={isDirty}
//     cancelLabel="رجوع" onCancel={backToList} ...>
//   X / Escape still close the whole modal; both paths get the same unsaved-changes check.
//
// A colored icon before the title (prompt 103): pass `icon` (a lucide icon) + `iconColor` (an IconBadge color:
// a section id or a meaning key, utils/sectionColors.js; default the theme's primary). No icon → none.
//   <Modal open title="حذف الفرع" icon={TriangleAlert} iconColor="danger" …>   (ConfirmDialog does it by its tone)
//
// Closes only with the X button, the cancel button or the Escape key.
// Clicking the dark backdrop does NOT close it, so typed form data is never lost by mistake.
// When `dirty` is true, closing first asks "تجاهل التغييرات" (a small confirm dialog). That is why
// the cancel button should come from `cancelLabel`: then it gets the same check as X / Escape.
import { useEffect, useId, useState } from "react";
import { TriangleAlert, X } from "lucide-react";
import Button from "./Button";
import IconBadge from "./IconBadge";

// size: sm (a confirm) · md (default) · lg (a two-column form) · xl (a wide form, e.g. the role's permissions).
const WIDTHS = { sm: "max-w-sm", md: "max-w-lg", lg: "max-w-2xl", xl: "max-w-4xl" };

function Modal({
  open,
  title,
  onClose,
  children,
  footer,
  size = "md",
  dirty = false,
  cancelLabel,
  onCancel,
  closeDisabled = false,
  icon,
  iconColor = "primary",
}) {
  const titleId = useId();
  // What to do after "تجاهل التغييرات" (close, or onCancel). null = the discard dialog is closed.
  const [pendingAction, setPendingAction] = useState(null);
  const discardOpen = pendingAction !== null;

  // X / cancel / Escape all go through here. action = onClose, or onCancel for the cancel button.
  function requestClose(action = onClose) {
    if (closeDisabled) return;
    if (dirty) {
      setPendingAction(() => action);
    } else {
      action();
    }
  }

  function handleDiscard() {
    const action = pendingAction;
    setPendingAction(null);
    action();
  }

  // Close with the Escape key. While the discard dialog is open, Escape belongs to it.
  useEffect(() => {
    if (!open || discardOpen) return;

    function handleKeyDown(event) {
      if (event.key === "Escape") requestClose();
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  });

  if (!open) return null;

  const widthClass = WIDTHS[size] ?? WIDTHS.md;

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
        <div
          className={`flex max-h-[90vh] w-full flex-col rounded-card border border-surface-border bg-surface shadow-popover ${widthClass}`}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
        >
          <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
            <div className="flex min-w-0 items-center gap-2.5">
              {icon && <IconBadge icon={icon} color={iconColor} size="sm" />}
              <h2 id={titleId} className="text-lg font-semibold text-slate-900">
                {title}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => requestClose()}
              disabled={closeDisabled}
              className="rounded-lg p-1 text-slate-500 outline-none hover:bg-slate-100 hover:text-slate-700 focus-visible:ring-2 focus-visible:ring-primary/40 disabled:opacity-60"
              title="إغلاق"
              aria-label="إغلاق"
            >
              <X size={20} />
            </button>
          </div>

          <div className="overflow-y-auto px-5 py-4">{children}</div>

          {(footer || cancelLabel) && (
            <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-5 py-3">
              {footer}
              {cancelLabel && (
                <Button variant="secondary" onClick={() => requestClose(onCancel ?? onClose)} disabled={closeDisabled}>
                  {cancelLabel}
                </Button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Unsaved-changes confirmation (same look as ConfirmDialog, which itself uses Modal). */}
      <Modal
        open={discardOpen}
        title="تجاهل التغييرات"
        icon={TriangleAlert}
        iconColor="danger"
        size="sm"
        onClose={() => setPendingAction(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setPendingAction(null)}>
              إلغاء
            </Button>
            <Button variant="danger" onClick={handleDiscard}>
              تجاهل التغييرات
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-700">لديك تغييرات غير محفوظة. هل تريد إغلاق النموذج بدون حفظ؟</p>
      </Modal>
    </>
  );
}

export default Modal;
