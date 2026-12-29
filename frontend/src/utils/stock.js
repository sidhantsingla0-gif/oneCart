export const LOW_STOCK_THRESHOLD = 5;

/**
 * Return tracked stock count for a specific product size, or null if untracked.
 */
export const getSizeStock = (product, size) => {
  if (!product || !size) return null;
  const value = product.stock?.[size];
  return typeof value === "number" ? value : null;
};

/**
 * Check whether a specific size has tracked stock of 0 or less.
 */
export const isSizeOutOfStock = (product, size) => {
  const stock = getSizeStock(product, size);
  return stock !== null && stock <= 0;
};

/**
 * Check whether all configured sizes of a product are tracked and out of stock.
 */
export const isProductOutOfStock = (product) => {
  const sizes = product?.sizes || [];
  if (sizes.length === 0) return false;
  const trackedSizes = sizes.filter((s) => getSizeStock(product, s) !== null);
  return trackedSizes.length > 0 && trackedSizes.length === sizes.length && trackedSizes.every((s) => getSizeStock(product, s) <= 0);
};

/**
 * Return a low-stock count badge number if tracked stock is positive and <= threshold.
 */
export const getLowStockCount = (product, selectedSize = null) => {
  if (selectedSize) {
    const sizeStock = getSizeStock(product, selectedSize);
    if (sizeStock !== null && sizeStock > 0 && sizeStock <= LOW_STOCK_THRESHOLD) {
      return sizeStock;
    }
    return null;
  }

  const sizes = product?.sizes || [];
  const tracked = sizes.map((s) => getSizeStock(product, s)).filter((v) => v !== null);
  if (tracked.length === 0) return null;

  const total = tracked.reduce((sum, count) => sum + Math.max(0, count), 0);
  return total > 0 && total <= LOW_STOCK_THRESHOLD ? total : null;
};
