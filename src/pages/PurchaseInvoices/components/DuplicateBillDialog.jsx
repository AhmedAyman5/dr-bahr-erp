// "رقم فاتورة مكرر": the question of the invoice form when saving a supplier bill number that the duplicate check
// (../useDuplicateBill) has just found on another invoice of the same supplier. Never blocks: "حفظ على أي حال" saves.
// Usage: <DuplicateBillDialog duplicate={duplicateToConfirm} onSave={saveAnyway} onBack={() => setDuplicateToConfirm(null)} />
//   duplicate = the other invoice ({ code }) or null (closed).
import ConfirmDialog from "../../../components/ui/ConfirmDialog";

function DuplicateBillDialog({ duplicate, onSave, onBack }) {
  return (
    <ConfirmDialog
      open={Boolean(duplicate)}
      title="رقم فاتورة مكرر"
      message={`هذا الرقم مسجل في الفاتورة ${duplicate?.code ?? ""} لنفس المورد. هل تريد الحفظ على أي حال؟`}
      confirmLabel="حفظ على أي حال"
      confirmVariant="primary"
      cancelLabel="رجوع"
      onConfirm={onSave}
      onCancel={onBack}
    />
  );
}

export default DuplicateBillDialog;
