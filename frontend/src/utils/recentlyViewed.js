export const RECENTLY_VIEWED_KEY = "onecart_recently_viewed";
export const MAX_RECENTLY_VIEWED = 8;

const hasStorage = () =>
  typeof window !== "undefined" && typeof window.localStorage !== "undefined";

/**
 * Safely read the ordered list of recently viewed product IDs from localStorage.
 */
export const readRecentlyViewed = () => {
  if (!hasStorage()) return [];
  try {
    const raw = window.localStorage.getItem(RECENTLY_VIEWED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((id) => String(id || "").trim())
      .filter(Boolean)
      .slice(0, MAX_RECENTLY_VIEWED);
  } catch {
    return [];
  }
};

/**
 * Prepend a viewed product ID (deduplicated, capped at MAX_RECENTLY_VIEWED) and persist.
 */
export const recordRecentlyViewed = (productId, currentList = []) => {
  const normalized = String(productId || "").trim();
  if (!normalized) return currentList;

  const nextList = [
    normalized,
    ...currentList.filter((id) => String(id) !== normalized),
  ].slice(0, MAX_RECENTLY_VIEWED);

  if (hasStorage()) {
    try {
      window.localStorage.setItem(RECENTLY_VIEWED_KEY, JSON.stringify(nextList));
    } catch {
      // Ignore storage quota or private-browsing errors
    }
  }

  return nextList;
};

/**
 * Clear recently viewed history from localStorage.
 */
export const clearRecentlyViewedStorage = () => {
  if (!hasStorage()) return;
  try {
    window.localStorage.removeItem(RECENTLY_VIEWED_KEY);
  } catch {
    // Ignore storage errors
  }
};
