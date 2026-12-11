// A product's image (صورة الصنف, Week 8: product-image.txt, week8flow §11.2) in a FIXED square box, so nothing moves
// when it arrives. Users: the products list (a small thumbnail per row) and the product edit modal (the big one).
//
// Usage:
//   <ProductImage product={row} lazy />           // the list: loaded only when the row comes on screen
//   <ProductImage product={details} size="lg" />  // the edit modal
//   product = any product answer: { id, name, image: { mimeType, sizeBytes, updatedAt } | null }.
//
// - product.image null → a gray placeholder icon, NO request.
// - else GET /products/:id/image as a Blob (services/productImage.js) → URL.createObjectURL → <img>. The URL is
//   revoked when the image changes or the box goes away. The request runs again only when image.updatedAt changes
//   (a new upload): the same image is not downloaded twice by one box.
// - lazy: an IntersectionObserver waits until the box is (nearly) on screen before asking.
// - a failed GET: its JSON is inside the Blob, so only the STATUS is read: 404 = no image (the placeholder; deleted
//   meanwhile), anything else = a "broken image" icon with the title "تعذر تحميل الصورة".
import { useEffect, useRef, useState } from "react";
import { ImageIcon, ImageOff } from "lucide-react";
import { getProductImage } from "../../services/productImage";

const SIZES = {
  sm: { box: "h-10 w-10", icon: 18 },
  lg: { box: "h-48 w-48", icon: 40 },
};

// Starts the download early: 200px before the row scrolls into view.
const LAZY_MARGIN = "200px";

function ProductImage({ product, size = "sm", lazy = false, className = "" }) {
  const { box, icon } = SIZES[size] ?? SIZES.sm;
  const productId = product?.id ?? "";
  // What decides a download: the product + the time of its image (a new upload = a new time).
  const imageKey = product?.image ? `${productId}:${product.image.updatedAt}` : "";

  const boxRef = useRef(null);
  // Not lazy (or a browser without IntersectionObserver): asked at once.
  const [visible, setVisible] = useState(() => !lazy || typeof IntersectionObserver === "undefined");
  // The last answer and the imageKey it belongs to: { key, url, status: "ready" | "none" | "error" }.
  const [loaded, setLoaded] = useState({ key: "", url: "", status: "" });

  // lazy: wait until the box is near the screen.
  useEffect(() => {
    if (visible || !imageKey) return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: LAZY_MARGIN },
    );
    observer.observe(boxRef.current);
    return () => observer.disconnect();
  }, [visible, imageKey]);

  // The download: once visible, and again when the image changes. The URL is revoked by the cleanup.
  useEffect(() => {
    if (!visible || !imageKey) return undefined;
    let cancelled = false;
    let url = "";
    getProductImage(productId)
      .then((blob) => {
        if (cancelled) return;
        url = URL.createObjectURL(blob);
        setLoaded({ key: imageKey, url, status: "ready" });
      })
      .catch((err) => {
        if (cancelled) return;
        const status = err?.response?.status === 404 ? "none" : "error";
        setLoaded({ key: imageKey, url: "", status });
      });
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [visible, imageKey, productId]);

  // Only an answer for the CURRENT image counts (an old URL is already revoked).
  const current = loaded.key === imageKey ? loaded : null;
  const name = product?.name ?? "";

  let content;
  if (!imageKey || current?.status === "none") {
    content = <ImageIcon size={icon} className="text-slate-300" aria-hidden="true" />;
  } else if (current?.status === "error") {
    content = <ImageOff size={icon} className="text-slate-400" aria-hidden="true" />;
  } else if (current?.url) {
    content = <img src={current.url} alt={`صورة ${name}`} className="h-full w-full object-contain" />;
  } else {
    content = null; // loading: the empty box (no jump when it arrives)
  }

  let title = "مفيش صورة";
  if (current?.status === "error") title = "تعذر تحميل الصورة";
  else if (imageKey && current?.status !== "none") title = `صورة ${name}`;

  // A box without a picture inside still tells what it is (a screen reader reads its title).
  const showsPicture = Boolean(current?.url) && current.status === "ready";
  return (
    <span
      ref={boxRef}
      title={title}
      role={showsPicture ? undefined : "img"}
      aria-label={showsPicture ? undefined : title}
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-50 ${box} ${className}`}
    >
      {content}
    </span>
  );
}

export default ProductImage;
