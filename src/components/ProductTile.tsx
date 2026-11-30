import { GlassWater, Plus } from "lucide-react";
import { memo, useEffect, useRef, useState } from "react";

import { isTemperatureProduct } from "../lib/order-options";
import { categoryLabels, type Product } from "../types";

interface ProductTileProps {
  product: Product;
  inCart: number;
  onChoose: (product: Product) => void;
}

/** One tappable product. Shows how many are already on the ticket. */
export const ProductTile = memo(function ProductTile({ product, inCart, onChoose }: ProductTileProps) {
  const [pulse, setPulse] = useState(false);
  const [broken, setBroken] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const temperature = isTemperatureProduct(product.name);
  const needsChoice = temperature || product.category === "normal_cocktail";
  const meta = temperature ? "ホット／アイス" : product.category === "normal_cocktail" ? "色・炭酸を選ぶ" : categoryLabels[product.category];

  return (
    <button
      type="button"
      className={`product-tile${inCart ? " is-in-cart" : ""}${pulse ? " is-pulse" : ""}`}
      aria-label={`${product.name}${needsChoice ? "（選択して追加）" : "を追加"}${inCart ? `、伝票に${inCart}点` : ""}`}
      onClick={() => {
        window.clearTimeout(timer.current);
        setPulse(true);
        timer.current = window.setTimeout(() => setPulse(false), 220);
        onChoose(product);
      }}
    >
      <span className="product-thumb" aria-hidden="true">
        {product.imageUrl && !broken ? (
          <img src={product.imageUrl} alt="" loading="lazy" decoding="async" onError={() => setBroken(true)} />
        ) : (
          <GlassWater />
        )}
      </span>
      <span className="product-copy">
        <strong>{product.name}</strong>
        <small>{meta}</small>
      </span>
      <span className="product-add" aria-hidden="true">
        {inCart ? `×${inCart}` : <Plus />}
      </span>
    </button>
  );
});
