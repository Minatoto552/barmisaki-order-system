import { memo, useState } from "react";

import { categoryEn } from "../lib/category-labels";
import { limitedState } from "../lib/limited";
import { isTemperatureProduct } from "../lib/order-options";
import { categoryLabels, type Product } from "../types";

export type ProductView = "image" | "compact";

interface ProductTileProps {
  product: Product;
  inCart: number;
  view: ProductView;
  rank?: number;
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
 * One product, styled after a cosmetics product card: photo, outlined category
 * tag, name, then one action. The action's hit area stretches over the whole
 * card so a tap anywhere adds the item (or opens the choices it needs).
 */
export const ProductTile = memo(function ProductTile({ product, inCart, view, rank, onChoose }: ProductTileProps) {
  const temperature = isTemperatureProduct(product.name);
  const needsChoice = temperature || product.category === "normal_cocktail";
  const soldOut = !product.isAvailable;
  const limited = limitedState(product) === "active";
  const note = temperature ? "ホット／アイスを選べます" : product.category === "normal_cocktail" ? "色と炭酸を選べます" : "";
  const label = soldOut
    ? `${product.name}（提供停止中）`
    : `${product.name}${needsChoice ? "（選択して追加）" : "を追加"}${inCart ? `、伝票に${inCart}点` : ""}`;

  return (
    <div className={`product-card is-${view}${inCart ? " is-in-cart" : ""}${soldOut ? " is-sold-out" : ""}`}>
      <span className="product-photo" aria-hidden="true">
        <ProductPhoto product={product} view={view} />
        {rank !== undefined && <span className="rank-badge">{String(rank).padStart(2, "0")}</span>}
        {limited && rank === undefined && <span className="limited-label">LIMITED</span>}
        {inCart > 0 && <span className="cart-badge">×{inCart}</span>}
        {soldOut && view === "image" && <span className="soldout-band">SOLD OUT</span>}
      </span>
      <span className="product-info">
        <span className="tag">
          {categoryEn[product.category]} {categoryLabels[product.category]}
        </span>
        <strong className="product-name">{product.name}</strong>
        {note && <span className="product-meta">{note}</span>}
      </span>
      <button type="button" className="card-action" aria-label={label} disabled={soldOut} onClick={() => onChoose(product)}>
        {soldOut ? "提供停止中" : needsChoice ? "選んで伝票へ" : "伝票に入れる"}
      </button>
    </div>
  );
});
