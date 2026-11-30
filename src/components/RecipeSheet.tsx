import { Minus, Plus } from "lucide-react";
import { useState } from "react";

import type { Order } from "../types";
import { Sheet } from "./Sheet";

/** Recipe for an original or seasonal drink, with adjustable text size for reading at the bar. */
export const RecipeSheet = ({ order, onClose }: { order: Order; onClose: () => void }) => {
  const [size, setSize] = useState(17);
  const recipe = order.category === "original_cocktail" || order.category === "halloween" ? order.recipe ?? "" : "";
  return (
    <Sheet
      title={order.productName}
      size="wide"
      onClose={onClose}
      footer={
        <div className="stepper" role="group" aria-label="文字の大きさ">
          <button type="button" aria-label="文字を小さく" disabled={size <= 13} onClick={() => setSize((value) => value - 2)}>
            <Minus />
          </button>
          <output>{size}</output>
          <button type="button" aria-label="文字を大きく" disabled={size >= 29} onClick={() => setSize((value) => value + 2)}>
            <Plus />
          </button>
        </div>
      }
    >
      <div className="recipe-sheet">
        {order.productImageUrl && <img className="recipe-photo" src={order.productImageUrl} alt={`${order.productName}の完成写真`} />}
        <p className="recipe-text" style={{ fontSize: size }}>
          {recipe || "レシピが登録されていません。"}
        </p>
      </div>
    </Sheet>
  );
};
