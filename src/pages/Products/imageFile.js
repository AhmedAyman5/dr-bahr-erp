// The product image file BEFORE the upload (Week 8: product-image.txt "Better: shrink the image in the browser"), and
// the Arabic texts of its errors. Plain functions (the browser's Image + canvas), no React, no API calls.
//
// The decision (prompt 81):
// - Only PNG, JPEG or WebP (the server reads the file's first bytes; the browser refuses a file it can't draw too).
// - A file that is ALREADY small (at most 800 px wide and 300 KB) goes AS IT IS: shrinking it again only loses
//   quality, and a small PNG / WebP keeps its transparency.
// - Anything bigger is drawn on a canvas, at most 800 px wide (never enlarged), and saved as JPEG quality 0.85 on a
//   WHITE background: JPEG has no transparency (a clear background would turn black), and the app shows images on
//   white cards anyway. A phone photo of 4 MB becomes ~100 KB.
// - Still 1 MB or more after that → refused here, with the server's own text (the server takes less than 1 MB).
//
// Usage: const result = await prepareImage(file); → { file } (to upload) or { error } (the Arabic text).
import { getErrorMessage } from "../../utils/errors";

export const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"];
// The server's limit: the file must be SMALLER than this (1,048,576 bytes).
export const MAX_IMAGE_BYTES = 1048576;
const MAX_WIDTH = 800;
const KEEP_AS_IS_BYTES = 300 * 1024;
const JPEG_QUALITY = 0.85;

// The doc's 5 texts (all on the field "file").
export const IMAGE_TEXTS = {
  type: "الصورة لازم تكون PNG أو JPEG أو WebP",
  size: "حجم الصورة لازم يكون أقل من 1 ميجا",
  required: "اختار صورة الأول",
  exists: "الصنف له صورة بالفعل: امسحها الأول",
  none: "الصنف ملوش صورة",
};

// canvas.toBlob as a Promise (null when the browser can't make the file).
function canvasToBlob(canvas, type, quality) {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

// The canvas copy: at most MAX_WIDTH wide, the same proportions, JPEG on white.
async function shrink(image) {
  const scale = Math.min(1, MAX_WIDTH / image.naturalWidth);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  const context = canvas.getContext("2d");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvasToBlob(canvas, "image/jpeg", JPEG_QUALITY);
}

export async function prepareImage(file) {
  if (!file) return { error: IMAGE_TEXTS.required };
  if (!IMAGE_TYPES.includes(file.type)) return { error: IMAGE_TEXTS.type };

  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    try {
      await image.decode();
    } catch {
      // Named .png but not a picture (a text file …): the browser can't read it.
      return { error: IMAGE_TEXTS.type };
    }
    if (image.naturalWidth <= MAX_WIDTH && file.size <= KEEP_AS_IS_BYTES) return { file };

    const blob = await shrink(image);
    if (!blob) return { error: IMAGE_TEXTS.type };
    if (blob.size >= MAX_IMAGE_BYTES) return { error: IMAGE_TEXTS.size };
    return { file: new File([blob], "image.jpg", { type: "image/jpeg" }) };
  } finally {
    URL.revokeObjectURL(url);
  }
}

// The Arabic text of a failed upload (POST). sentBytes = the size of the file sent: the two 400 BAD_REQUEST "file"
// refusals (type / size) are told apart by it, never by the English message (CLAUDE.md §3 rule 9).
// A 404 = the product itself was deleted meanwhile.
export function getUploadErrorMessage(err, sentBytes) {
  const { code, field } = err?.response?.data || {};
  if (err?.response?.status === 404) return "الصنف غير موجود أو محذوف";
  if (field === "file") {
    if (code === "ALREADY_EXISTS") return IMAGE_TEXTS.exists;
    if (code === "VALIDATION_FAILED") return IMAGE_TEXTS.required;
    if (code === "BAD_REQUEST") return sentBytes >= MAX_IMAGE_BYTES ? IMAGE_TEXTS.size : IMAGE_TEXTS.type;
  }
  return getErrorMessage(err);
}
