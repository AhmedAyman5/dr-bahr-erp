// Week 8 (product-image.txt, week8flow §11.2): the bytes of a product's image (صورة الصنف), for any screen that shows
// it (components/ui/ProductImage). `<img src=".../products/x/image">` would not send the token (401), so the image is
// fetched as a Blob through the ONE axios instance. Upload / delete are the Products page's own calls (productsApi.js).
import api from "./api";

// GET /products/:id/image (products.view) → a Blob (image/png | image/jpeg | image/webp).
// A failed request keeps its JSON error INSIDE a Blob: callers read the STATUS (404 = no image), never the body.
export async function getProductImage(productId) {
  const response = await api.get(`/products/${productId}/image`, { responseType: "blob" });
  return response.data;
}
