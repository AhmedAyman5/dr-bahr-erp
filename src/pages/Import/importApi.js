// All backend calls of the import page. Docs: ../backend/doc/week5/import.txt (+ the warehouses: week1 inventory.txt,
// branch.txt). Permission: import.run.
import api from "../../services/api";
import { OPENING_STOCK } from "./importTexts";

// The warehouses of the opening-stock type ("<warehouse> — <branch>").
export async function getInventories() {
  const response = await api.get("/inventory");
  return response.data.data;
}

export async function getBranches() {
  const response = await api.get("/branch");
  return response.data.data;
}

// The empty .xlsx template of a type: the FILE itself (a Blob), not JSON.
export async function downloadTemplate(type) {
  const response = await api.get(`/import/templates/${type}`, { responseType: "blob" });
  return response.data;
}

// multipart/form-data: "file" (+ "warehouseId" for opening-stock only).
function toImportForm(type, file, warehouseId) {
  const form = new FormData();
  form.append("file", file);
  if (type === OPENING_STOCK) form.append("warehouseId", warehouseId);
  return form;
}

// api.js sends JSON by default, and axios would turn a FormData into JSON under that header. "multipart/form-data"
// keeps it a FormData; the browser then writes the real header itself (with the boundary).
const MULTIPART = { headers: { "Content-Type": "multipart/form-data" } };

// The preview (?dryRun=true, nothing saved) → { ok, total, valid, errors: [{ row, column, code, message }] }.
export async function previewImport(type, file, warehouseId) {
  const response = await api.post(`/import/${type}`, toImportForm(type, file, warehouseId), {
    ...MULTIPART,
    params: { dryRun: true },
  });
  return response.data.data;
}

// The import (everything or nothing) → { type, created }.
export async function runImport(type, file, warehouseId) {
  const response = await api.post(`/import/${type}`, toImportForm(type, file, warehouseId), MULTIPART);
  return response.data.data;
}
