import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useState } from "react";

import { categoryEn } from "../lib/category-labels";
import { formatPeriod } from "../lib/limited";
import { useMediaQuery } from "../lib/use-media-query";
import { categoryLabels, type Product } from "../types";

const INTERVAL_MS = 5000;

/** Position of slide i relative to the current one, wrapped so neighbours sit on both sides. */
const offsetOf = (i: number, current: number, count: number) => {
  if (count < 2) return i - current;
  let offset = (((i - current) % count) + count) % count;
  if (offset > count / 2) offset -= count;
  return offset;
};

const HeroPhoto = ({ product }: { product: Product }) => {
  const [broken, setBroken] = useState(false);
  if (product.imageUrl && !broken) {
    return <img src={product.imageUrl} alt="" decoding="async" onError={() => setBroken(true)} />;
  }
  return <span className="hero-fallback">{product.name}</span>;
};

interface HeroSliderProps {
  items: Product[];
  onChoose: (product: Product) => void;
}

/**
 * Main visual for limited-time items. The current slide sits in the centre with
 * its neighbours visible at the sides; it advances every five seconds unless
 * the pointer or focus is on it, or the viewer prefers reduced motion.
 */
export const HeroSlider = ({ items, onChoose }: HeroSliderProps) => {
  const reduceMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const count = items.length;
  const current = count ? index % count : 0;
  const playing = count > 1 && !paused && !reduceMotion;

  useEffect(() => {
    if (!playing) return undefined;
    const timer = window.setInterval(() => setIndex((value) => (value + 1) % count), INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [playing, count]);

  if (!count) return null;
  const go = (next: number) => setIndex(((next % count) + count) % count);

  return (
    <section
      className="hero"
      aria-roledescription="カルーセル"
      aria-label="期間限定メニュー"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setPaused(false);
      }}
    >
      <div className="hero-stage" aria-live={playing ? "off" : "polite"}>
        {items.map((item, i) => {
          const offset = offsetOf(i, current, count);
          const isCurrent = offset === 0;
          return (
            <article
              key={item.id}
              className={`hero-slide${isCurrent ? " is-current" : ""}${Math.abs(offset) > 1 ? " is-away" : ""}`}
              style={{ transform: `translateX(calc(-50% + ${offset * 100}%))` }}
              aria-roledescription="スライド"
              aria-label={`${i + 1} / ${count}：${item.name}`}
              aria-hidden={!isCurrent}
              onClick={isCurrent ? undefined : () => go(i)}
            >
              <div className="hero-photo">
                <HeroPhoto product={item} />
              </div>
              <div className="hero-copy">
                <p className="hero-eyebrow">
                  LIMITED MENU<span>期間限定</span>
                </p>
                <h2 className="hero-name">{item.name}</h2>
                {item.limitedFrom && item.limitedUntil && (
                  <p className="hero-period">{formatPeriod(item.limitedFrom, item.limitedUntil)}</p>
                )}
                <span className="tag">
                  {categoryEn[item.category]} {categoryLabels[item.category]}
                </span>
                <button
                  type="button"
                  className="btn-outline"
                  tabIndex={isCurrent ? 0 : -1}
                  onClick={(event) => {
                    event.stopPropagation();
                    onChoose(item);
                  }}
                >
                  ご注文はこちら
                </button>
              </div>
            </article>
          );
        })}
        {count > 1 && (
          <>
            <button type="button" className="hero-arrow is-prev" aria-label="前のスライド" onClick={() => go(current - 1)}>
              <ChevronLeft />
            </button>
            <button type="button" className="hero-arrow is-next" aria-label="次のスライド" onClick={() => go(current + 1)}>
              <ChevronRight />
            </button>
          </>
        )}
      </div>
      {count > 1 && (
        <div className="hero-dots" role="group" aria-label="スライドを選ぶ">
          {items.map((item, i) => (
            <button
              key={item.id}
              type="button"
              aria-label={`${i + 1}枚目：${item.name}`}
              aria-current={i === current}
              onClick={() => go(i)}
            />
          ))}
        </div>
      )}
    </section>
  );
};
