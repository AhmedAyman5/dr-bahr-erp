// «صورة الصنف» in the product edit modal (Week 8: product-image.txt, week8flow §11.2): the image big + its buttons
// for products.manage: «رفع صورة» (no image yet) · «تغيير الصورة» (= DELETE then POST) · «مسح الصورة» (asks first:
// deleted for good). Each button saves AT ONCE (its own request): the modal's «حفظ» is not needed for the image.
//
// Usage: <ProductImageField product={details ?? product} onChanged={reReadProduct} disabled={saving} />
//   onChanged() = re-read the product (its image.updatedAt), after every attempt: a 409 / 404 means someone else
//   changed the image meanwhile, and the re-read shows the real one.
// The file is checked and shrunk in the browser first (imageFile.js); its errors show under the image.
import { useRef, useState } from "react";
import { ImagePlus, RefreshCw, Trash2 } from "lucide-react";
import Button from "../../../components/ui/Button";
import ConfirmDialog from "../../../components/ui/ConfirmDialog";
import ProductImage from "../../../components/ui/ProductImage";
import useAutoHideMessage from "../../../hooks/useAutoHideMessage";
import useSessionUser from "../../../hooks/useSessionUser";
import { getErrorMessage } from "../../../utils/errors";
import { hasPermission } from "../../../utils/permissions";
import { IMAGE_TEXTS, IMAGE_TYPES, getUploadErrorMessage, prepareImage } from "../imageFile";
import { deleteProductImage, uploadProductImage } from "../productsApi";

// DELETE that does not mind "no image" (404): the goal of «تغيير الصورة» is the new one.
async function deleteIfAny(productId) {
  try {
    await deleteProductImage(productId);
  } catch (err) {
    if (err?.response?.status !== 404) throw err;
  }
}

function ProductImageField({ product, onChanged, disabled = false }) {
  const canManage = hasPermission(useSessionUser(), "products.manage");
  const hasImage = Boolean(product.image);
  const inputRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, showSuccessMessage, hideSuccessMessage] = useAutoHideMessage();
  const [confirmOpen, setConfirmOpen] = useState(false);

  function pickFile() {
    setError("");
    hideSuccessMessage();
    inputRef.current?.click();
  }

  // A file was chosen: check + shrink it, then upload (after deleting the old one for «تغيير الصورة»).
  async function handleFile(event) {
    const file = event.target.files?.[0];
    event.target.value = ""; // the same file may be chosen again later
    if (!file) return;
    setBusy(true);
    const prepared = await prepareImage(file);
    if (prepared.error) {
      setError(prepared.error);
      setBusy(false);
      return;
    }
    const replacing = hasImage;
    try {
      if (replacing) await deleteIfAny(product.id);
      await uploadProductImage(product.id, prepared.file);
      setError("");
      showSuccessMessage(replacing ? "تم تغيير الصورة" : "تم رفع الصورة");
    } catch (err) {
      setError(getUploadErrorMessage(err, prepared.file.size));
    }
    setBusy(false);
    onChanged();
  }

  async function handleDelete() {
    setBusy(true);
    try {
      await deleteProductImage(product.id);
      setError("");
      showSuccessMessage("تم مسح الصورة");
    } catch (err) {
      // 404: no image any more (deleted meanwhile); the re-read shows it.
      setError(err?.response?.status === 404 ? IMAGE_TEXTS.none : getErrorMessage(err));
    }
    setBusy(false);
    setConfirmOpen(false);
    onChanged();
  }

  const locked = disabled || busy;

  return (
    <section>
      <h3 className="mb-3 border-b border-slate-200 pb-2 text-sm font-semibold text-slate-700">صورة الصنف</h3>
      <div className="flex flex-wrap items-start gap-4">
        <ProductImage product={product} size="lg" />
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          {canManage && (
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" onClick={pickFile} loading={busy && !confirmOpen} disabled={locked}>
                {hasImage ? <RefreshCw size={16} /> : <ImagePlus size={16} />}
                {hasImage ? "تغيير الصورة" : "رفع صورة"}
              </Button>
              {hasImage && (
                <Button variant="danger-ghost" onClick={() => setConfirmOpen(true)} disabled={locked}>
                  <Trash2 size={16} />
                  مسح الصورة
                </Button>
              )}
              <input
                ref={inputRef}
                type="file"
                accept={IMAGE_TYPES.join(",")}
                className="hidden"
                aria-label="ملف الصورة"
                onChange={handleFile}
              />
            </div>
          )}
          <p className="text-xs text-slate-500">
            صورة واحدة للصنف: PNG أو JPEG أو WebP. البرنامج بيصغّرها لوحده قبل الرفع، ولازم تبقى أقل من 1 ميجا.
            {canManage && " الصورة بتتحفظ على طول، من غير «حفظ»."}
          </p>
          {error && (
            <p role="alert" className="text-sm text-red-600">
              {error}
            </p>
          )}
          {successMessage && !error && <p className="text-sm text-green-700">{successMessage}</p>}
        </div>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title="مسح الصورة"
        message="الصورة هتتمسح نهائي، ومش هترجع تاني. تقدر ترفع صورة جديدة بعدها."
        confirmLabel="مسح الصورة"
        onConfirm={handleDelete}
        onCancel={() => setConfirmOpen(false)}
        loading={busy}
      />
    </section>
  );
}

export default ProductImageField;
