import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent, type TransitionEvent } from "react";

import { categoryEn } from "../lib/category-labels";
import { formatPeriod } from "../lib/limited";
import { useMediaQuery } from "../lib/use-media-query";
import { categoryLabels, type Product } from "../types";

const INTERVAL_MS = 5000;
/** Horizontal distance a swipe must travel before it changes the slide. */
const SWIPE_PX = 40;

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
 * Main visual for limited-time items.
 *
 * Slides sit side by side on one track that moves as a whole, so a slide never
 * passes over another. A copy of the last slide sits before the first and a
 * copy of the first after the last; after moving onto a copy the track jumps,
 * without animation, to the matching real slide. It advances every five
 * seconds unless pointer or focus is on it, or reduced motion is preferred.
 */
export const HeroSlider = ({ items, onChoose }: HeroSliderProps) => {
  const reduceMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const count = items.length;
  const loop = count > 1;
  // Track positions: 0 = copy of last, 1..count = real slides, count + 1 = copy of first.
  const [position, setPosition] = useState(loop ? 1 : 0);
  const [animate, setAnimate] = useState(true);
  const [paused, setPaused] = useState(false);
  const swipeStart = useRef<{ x: number; y: number } | null>(null);
  const playing = loop && !paused && !reduceMotion;
  const safe = loop ? Math.min(Math.max(position, 0), count + 1) : 0;
  const current = loop ? (((safe - 1) % count) + count) % count : 0;

  const slides = loop ? [items[count - 1], ...items, items[0]] : items;

  const step = (delta: number) => {
    if (!loop) return;
    setAnimate(true);
    // Without animation there is no transition end to land on, so wrap directly.
    if (reduceMotion) setPosition((value) => ((((value - 1 + delta) % count) + count) % count) + 1);
    else setPosition((value) => Math.min(Math.max(value + delta, 0), count + 1));
  };

  const goTo = (index: number) => {
    setAnimate(true);
    setPosition(index + 1);
  };

  useEffect(() => {
    if (!playing) return undefined;
    const timer = window.setInterval(() => {
      setAnimate(true);
      setPosition((value) => Math.min(value + 1, count + 1));
    }, INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [playing, count]);

  // After an unanimated jump, turn animation back on for the next move.
  useEffect(() => {
    if (animate) return undefined;
    const frame = window.requestAnimationFrame(() => window.requestAnimationFrame(() => setAnimate(true)));
    return () => window.cancelAnimationFrame(frame);
  }, [animate]);

  // Touch swipe: vertical drags keep scrolling the page (touch-action: pan-y in CSS).
  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse") return;
    swipeStart.current = { x: event.clientX, y: event.clientY };
  };

  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const start = swipeStart.current;
    swipeStart.current = null;
    if (!start) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.abs(dx) >= SWIPE_PX && Math.abs(dx) > Math.abs(dy)) step(dx < 0 ? 1 : -1);
  };

  const onTransitionEnd = (event: TransitionEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget || event.propertyName !== "transform") return;
    if (safe === 0) {
      setAnimate(false);
      setPosition(count);
    } else if (safe === count + 1) {
      setAnimate(false);
      setPosition(1);
    }
  };

  if (!count) return null;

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
      <div
        className="hero-stage"
        aria-live={playing ? "off" : "polite"}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={() => (swipeStart.current = null)}
      >
        <div
          className={`hero-track${animate ? "" : " is-jumping"}`}
          // The slide width and edge gap come from CSS (--slide, --edge) so phones can use wider slides.
          style={{ "--pos": safe } as CSSProperties}
          onTransitionEnd={onTransitionEnd}
        >
          {slides.map((item, i) => {
            const isCurrent = i === safe;
            const isCopy = loop && (i === 0 || i === count + 1);
            const realIndex = loop ? (((i - 1) % count) + count) % count : i;
            return (
              <article
                key={isCopy ? `copy-${i}-${item.id}` : item.id}
                className={`hero-slide${isCurrent ? " is-current" : ""}`}
                aria-roledescription="スライド"
                aria-label={`${realIndex + 1} / ${count}：${item.name}`}
                aria-hidden={!isCurrent || isCopy}
                onClick={isCurrent ? undefined : () => step(i - safe)}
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
                    tabIndex={isCurrent && !isCopy ? 0 : -1}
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
        </div>
        {loop && (
          <>
            <button type="button" className="hero-arrow is-prev" aria-label="前のスライド" onClick={() => step(-1)}>
              <ChevronLeft />
            </button>
            <button type="button" className="hero-arrow is-next" aria-label="次のスライド" onClick={() => step(1)}>
              <ChevronRight />
            </button>
          </>
        )}
      </div>
      {loop && (
        <div className="hero-dots" role="group" aria-label="スライドを選ぶ">
          {items.map((item, i) => (
            <button key={item.id} type="button" aria-label={`${i + 1}枚目：${item.name}`} aria-current={i === current} onClick={() => goTo(i)} />
          ))}
        </div>
      )}
    </section>
  );
};
