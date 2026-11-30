import { colorLabels, type OrderOptions } from "../types";

/** Compact summary of a normal cocktail's choices: two colors, soda, and aphrodisiac. */
export const OptionChips = ({ options }: { options: OrderOptions }) => {
  if (!options.color1 || !options.color2) return null;
  return (
    <span className="options">
      <span className="pair">
        <i className={`color-dot color-${options.color1}`} aria-hidden="true" />
        <i className={`color-dot color-${options.color2}`} aria-hidden="true" />
        {colorLabels[options.color1]}・{colorLabels[options.color2]}
      </span>
      <span>炭酸{options.carbonated ? "あり" : "なし"}</span>
      <span>媚薬{options.aphrodisiac ? "あり" : "なし"}</span>
    </span>
  );
};
