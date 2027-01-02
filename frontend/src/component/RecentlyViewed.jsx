import React, { useContext, useMemo } from "react";
import Tittle from "./Tittle";
import Card from "./Card";
import { shopDataContext } from "../context/ShopContext.jsx";

function RecentlyViewed({ excludeProductId = null, maxItems = 4 }) {
  const { products, recentlyViewed, clearRecentlyViewed } =
    useContext(shopDataContext);

  const viewedProducts = useMemo(() => {
    if (!Array.isArray(recentlyViewed) || recentlyViewed.length === 0) {
      return [];
    }

    const productMap = new Map(products.map((p) => [String(p._id), p]));
    return recentlyViewed
      .filter((id) => String(id) !== String(excludeProductId || ""))
      .map((id) => productMap.get(String(id)))
      .filter(Boolean)
      .slice(0, maxItems);
  }, [products, recentlyViewed, excludeProductId, maxItems]);

  if (viewedProducts.length === 0) return null;

  return (
    <div className="my-12 md:px-[60px] px-4">
      <div className="flex items-center justify-between mb-6 md:px-4">
        <Tittle text1={"RECENTLY"} text2={"VIEWED"} />
        <button
          type="button"
          onClick={clearRecentlyViewed}
          className="text-xs text-gray-400 hover:text-white underline cursor-pointer"
        >
          Clear History
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-6">
        {viewedProducts.map((item) => (
          <Card
            key={item._id}
            id={item._id}
            name={item.name}
            price={item.price}
            image={item.image1}
          />
        ))}
      </div>
    </div>
  );
}

export default RecentlyViewed;
