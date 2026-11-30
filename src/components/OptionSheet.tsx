import { Flame, Minus, Plus, Snowflake } from "lucide-react";
import { useState } from "react";

import { isDrinkTemperature, isTemperatureProduct } from "../lib/order-options";
import { validateOrderOptions } from "../lib/validation";
import {
  cocktailColors,
  colorLabels,
  drinkTemperatureLabels,
  drinkTemperatures,
  type OrderOptions,
  type Product,
} from "../types";
import { Sheet } from "./Sheet";

interface OptionSheetProps {
  product: Product;
  onClose: () => void;
  onAdd: (options: OrderOptions, quantity: number) => void;
}

/** Choices a product needs before it goes on the ticket: temperature, or a normal cocktail's colors and extras. */
export const OptionSheet = ({ product, onClose, onAdd }: OptionSheetProps) => {
  const [options, setOptions] = useState<OrderOptions>({});
  const [quantity, setQuantity] = useState(1);
  const [errors, setErrors] = useState<string[]>([]);
  const temperature = isTemperatureProduct(product.name);

  const set = (patch: OrderOptions) => setOptions((current) => ({ ...current, ...patch }));

  const add = () => {
    const next = temperature
      ? isDrinkTemperature(options.temperature)
        ? []
        : ["ホットかアイスを選んでください。"]
      : validateOrderOptions(product.category, options);
    setErrors(next);
    if (next.length) return;
    onAdd(options, quantity);
  };

  const yesNo = (key: "carbonated" | "aphrodisiac", label: string) => (
    <div className="sheet-section">
      <h3>{label}</h3>
      <div className="choice-grid">
        {[true, false].map((value) => (
          <button
            key={String(value)}
            type="button"
            className="choice"
            aria-pressed={options[key] === value}
            onClick={() => set({ [key]: value })}
          >
            {value ? "あり" : "なし"}
          </button>
        ))}
      </div>
    </div>
  );

  const colorRow = (key: "color1" | "color2", label: string) => (
    <div className="sheet-section">
      <h3>{label}</h3>
      <div className="swatches">
        {cocktailColors.map((color) => (
          <button
            key={color}
            type="button"
            className="swatch"
            aria-pressed={options[key] === color}
            aria-label={`${label} ${colorLabels[color]}`}
            onClick={() => set({ [key]: color })}
          >
            <i className={`color-dot color-${color}`} aria-hidden="true" />
            {colorLabels[color]}
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <Sheet
      title={product.name}
      onClose={onClose}
      footer={
        <>
          <div className="stepper" role="group" aria-label="数量">
            <button type="button" aria-label="1つ減らす" disabled={quantity <= 1} onClick={() => setQuantity((value) => value - 1)}>
              <Minus />
            </button>
            <output aria-live="polite">{quantity}</output>
            <button type="button" aria-label="1つ増やす" disabled={quantity >= 20} onClick={() => setQuantity((value) => value + 1)}>
              <Plus />
            </button>
          </div>
          <button type="button" className="btn btn-primary btn-lg" onClick={add}>
            伝票に追加
          </button>
        </>
      }
    >
      {temperature ? (
        <div className="sheet-section">
          <h3>温度</h3>
          <div className="choice-grid">
            {drinkTemperatures.map((value) => (
              <button
                key={value}
                type="button"
                className="choice"
                aria-pressed={options.temperature === value}
                onClick={() => set({ temperature: value })}
              >
                {value === "hot" ? <Flame /> : <Snowflake />}
                {drinkTemperatureLabels[value]}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <>
          {colorRow("color1", "1色目")}
          {colorRow("color2", "2色目")}
          {yesNo("carbonated", "炭酸")}
          {yesNo("aphrodisiac", "媚薬")}
        </>
      )}
      {errors.length > 0 && (
        <div className="form-errors" role="alert">
          {errors.map((error) => (
            <span key={error}>{error}</span>
          ))}
        </div>
      )}
    </Sheet>
  );
};
