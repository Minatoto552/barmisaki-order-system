import { Plus } from "lucide-react";
import { memo, useState } from "react";

import { isTemperatureProduct } from "../lib/order-options";
import { categoryLabels, type Product } from "../types";

export type ProductView = "image" | "compact";

interface ProductTileProps {
  product: Product;
  inCart: number;
  view: ProductView;
  onChoose: (product: Product) => void;
}

/** Photo, or a plain panel when there is none. The large card repeats the name there; the list row stays blank. */
const ProductPhoto = ({ product, view }: { product: Product; view: ProductView }) => {
  const [broken, setBroken] = useState(false);
  if (product.imageUrl && !broken) {
    return <img src={product.imageUrl} alt="" loading="lazy" decoding="async" onError={() => setBroken(true)} />;
  }
  return view === "image" ? <span className="photo-fallback">{product.name}</span> : null;
};

/**
 * One product. The whole card adds to the ticket (or opens the choices it
 * needs); the "追加" mark is the visible cue for that action.
 */
export const ProductTile = memo(function ProductTile({ product, inCart, view, onChoose }: ProductTileProps) {
  const temperature = isTemperatureProduct(product.name);
  const needsChoice = temperature || product.category === "normal_cocktail";
  const meta = temperature
    ? `${categoryLabels[product.category]}・ホット／アイス`
    : product.category === "normal_cocktail"
      ? "色と炭酸を選べます"
      : categoryLabels[product.category];

  return (
    <button
      type="button"
      className={`product-card is-${view}${inCart ? " is-in-cart" : ""}`}
      aria-label={`${product.name}${needsChoice ? "（選択して追加）" : "を追加"}${inCart ? `、伝票に${inCart}点` : ""}`}
      onClick={() => onChoose(product)}
    >
      <span className="product-photo" aria-hidden="true">
        <ProductPhoto product={product} view={view} />
        {inCart > 0 && view === "image" && <span className="in-cart-mark">伝票 ×{inCart}</span>}
      </span>
      <span className="product-info">
        <strong className="product-name">{product.name}</strong>
        <span className="product-meta">{meta}</span>
      </span>
      <span className="product-action" aria-hidden="true">
        {inCart > 0 && view === "compact" && <span className="in-cart-count">×{inCart}</span>}
        <span className="add-mark">
          <Plus />
          {needsChoice ? "選ぶ" : "追加"}
        </span>
      </span>
    </button>
  );
});
