// «المستندات» of a vehicle's details: the active documents, the next to expire first (the server's order).
// تاريخ الانتهاء: ended = red «خلص», within 30 days = amber «باقي N يوم», else plain (vehicleDocuments.getExpiryState).
// With vehicles.manage: «إضافة مستند», and per row «تجديد» (a new expiry date) + حذف (asks first).
// onChanged(message) → the page shows it and refreshes the vehicle; onError(message) → the page's error alert.
import { useState } from "react";
import { Plus, RefreshCcw, Trash2 } from "lucide-react";
import SectionCard from "../../../components/documents/SectionCard";
import Button from "../../../components/ui/Button";
import ConfirmDialog from "../../../components/ui/ConfirmDialog";
import DataTable from "../../../components/ui/DataTable";
import { todayDay } from "../../../utils/dates";
import { formatDay } from "../../../utils/format";
import { VEHICLE_DOCUMENT_TYPES, getLabel } from "../../../utils/labels";
import { getDocumentErrorMessage, getExpiryState } from "../vehicleDocuments";
import { deleteVehicleDocument } from "../vehiclesApi";
import VehicleDocumentModal from "./VehicleDocumentModal";

const TONES = {
  red: { date: "font-semibold text-red-700", chip: "border-red-200 bg-red-50 text-red-700" },
  amber: { date: "font-semibold text-amber-700", chip: "border-amber-200 bg-amber-50 text-amber-700" },
};

function ExpiryCell({ expiryDate, today }) {
  const state = getExpiryState(expiryDate, today);
  if (!state) return <span className="whitespace-nowrap">{formatDay(expiryDate)}</span>;
  const tone = TONES[state.tone];
  return (
    <span className="flex flex-wrap items-center gap-2">
      <span className={`whitespace-nowrap ${tone.date}`}>{formatDay(expiryDate)}</span>
      <span className={`whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-medium ${tone.chip}`}>
        {state.text}
      </span>
    </span>
  );
}

function VehicleDocumentsCard({ vehicle, canManage, onChanged, onError }) {
  const today = todayDay();
  // null = closed · { document: null } = add · { document: row } = renew
  const [modal, setModal] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const documents = vehicle.documents ?? [];

  const columns = [
    { key: "type", label: "نوع المستند", render: (row) => getLabel(VEHICLE_DOCUMENT_TYPES, row.type) },
    {
      key: "number",
      label: "رقم المستند",
      render: (row) => (row.number ? <span dir="ltr">{row.number}</span> : "-"),
    },
    { key: "issueDate", label: "تاريخ الإصدار", render: (row) => formatDay(row.issueDate) },
    { key: "expiryDate", label: "تاريخ الانتهاء", render: (row) => <ExpiryCell expiryDate={row.expiryDate} today={today} /> },
  ];

  function handleSaved(message) {
    setModal(null);
    onChanged(message);
  }

  async function handleDelete() {
    setDeleting(true);
    try {
      await deleteVehicleDocument(toDelete.id);
      onChanged(`تم حذف ${getLabel(VEHICLE_DOCUMENT_TYPES, toDelete.type)}`);
    } catch (err) {
      onError(getDocumentErrorMessage(err));
    }
    setDeleting(false);
    setToDelete(null);
  }

  function renderActions(row) {
    const label = getLabel(VEHICLE_DOCUMENT_TYPES, row.type);
    return (
      <>
        <Button variant="ghost" size="icon" title="تجديد" aria-label={`تجديد ${label}`} onClick={() => setModal({ document: row })}>
          <RefreshCcw size={16} />
        </Button>
        <Button variant="danger-ghost" size="icon" title="حذف" aria-label={`حذف ${label}`} onClick={() => setToDelete(row)}>
          <Trash2 size={16} />
        </Button>
      </>
    );
  }

  return (
    <SectionCard title="المستندات">
      {canManage && (
        <div className="mb-3 flex justify-end">
          <Button variant="secondary" onClick={() => setModal({ document: null })}>
            <Plus size={16} />
            إضافة مستند
          </Button>
        </div>
      )}
      {documents.length === 0 ? (
        <p className="text-sm text-slate-500">مفيش مستندات متسجلة للعربية دي.</p>
      ) : (
        <DataTable columns={columns} rows={documents} renderActions={canManage ? renderActions : undefined} dense />
      )}

      {modal && (
        <VehicleDocumentModal
          vehicleId={vehicle.id}
          document={modal.document}
          onClose={() => setModal(null)}
          onSaved={handleSaved}
        />
      )}
      <ConfirmDialog
        open={Boolean(toDelete)}
        title="حذف المستند"
        message={`هل أنت متأكد من حذف ${toDelete ? getLabel(VEHICLE_DOCUMENT_TYPES, toDelete.type) : ""} ${toDelete?.number ?? ""}؟`}
        confirmLabel="حذف المستند"
        onConfirm={handleDelete}
        onCancel={() => setToDelete(null)}
        loading={deleting}
      />
    </SectionCard>
  );
}

export default VehicleDocumentsCard;
