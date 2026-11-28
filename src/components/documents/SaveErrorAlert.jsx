// The error on top of a document form after a failed save (or "راجع الحقول المحددة باللون الأحمر").
// detailsLink: the document changed status meanwhile (409 INVALID_STATUS on edit) → "عرض التفاصيل" after the message.
// Usage:
//   <SaveErrorAlert message={topError} detailsLink={statusBlocked && isEdit ? `/purchase-invoices/${invoice.id}` : null} />
import { Link } from "react-router-dom";
import Alert from "../ui/Alert";

function SaveErrorAlert({ message, detailsLink }) {
  if (!message) return null;
  return (
    <Alert type="error" className="mb-4">
      {message}
      {detailsLink && (
        <Link to={detailsLink} className="ms-2 font-medium underline">
          عرض التفاصيل
        </Link>
      )}
    </Alert>
  );
}

export default SaveErrorAlert;
