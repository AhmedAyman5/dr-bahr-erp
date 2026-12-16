// Usage:
//   <ConfirmDialog
//     open={Boolean(branchToDelete)}
//     message={`هل أنت متأكد من حذف ${branchToDelete?.name}؟`}
//     onConfirm={handleDelete}
//     onCancel={() => setBranchToDelete(null)}
//     loading={deleting}
//   />
// Destructive actions keep the red confirm button (default). A safe action passes confirmVariant="primary".
// The title gets a colored icon by the same tone (prompt 103): red + a warning sign for a destructive confirm, the
// theme's primary + a check for a safe one.
import { CircleCheck, TriangleAlert } from "lucide-react";
import Button from "./Button";
import Modal from "./Modal";

const TONE_ICONS = {
  danger: { icon: TriangleAlert, color: "danger" },
  primary: { icon: CircleCheck, color: "primary" },
};

function ConfirmDialog({
  open,
  title = "تأكيد الحذف",
  message = "هل أنت متأكد من الحذف؟",
  confirmLabel = "حذف",
  cancelLabel = "إلغاء",
  onConfirm,
  onCancel,
  loading = false,
  confirmVariant = "danger",
}) {
  const tone = TONE_ICONS[confirmVariant] ?? TONE_ICONS.danger;
  return (
    <Modal
      open={open}
      title={title}
      icon={tone.icon}
      iconColor={tone.color}
      onClose={loading ? () => {} : onCancel}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onCancel} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button variant={confirmVariant} onClick={onConfirm} loading={loading}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <p className="text-sm text-slate-700">{message}</p>
    </Modal>
  );
}

export default ConfirmDialog;
