// The products list filters (plain, no React): category, type and search work together ("" = all).

// Case-insensitive search in name, code and barcode.
function matchesSearch(product, search) {
  const text = search.trim().toLowerCase();
  if (!text) return true;
  return [product.name, product.code, product.barcode].some((value) =>
    (value || "").toLowerCase().includes(text),
  );
}

// filters = { categoryId, itemType, search }
export function filterProducts(products, { categoryId, itemType, search }) {
  return products.filter(
    (product) =>
      (!categoryId || product.categoryId === categoryId) &&
      (!itemType || product.itemType === itemType) &&
      matchesSearch(product, search),
  );
}
