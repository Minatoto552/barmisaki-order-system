import { Check, ChevronLeft, ChevronRight, LayoutGrid, List, ReceiptText, Search, SearchX } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

import { HeroSlider } from "../components/HeroSlider";
import { OptionChips } from "../components/OptionChips";
import { OptionSheet } from "../components/OptionSheet";
import { ProductTile, type ProductView } from "../components/ProductTile";
import { Sheet } from "../components/Sheet";
import { Ticket } from "../components/Ticket";
import { useCart } from "../lib/cart-context";
import { categoryEn } from "../lib/category-labels";
import { useData } from "../lib/data";
import { limitedState } from "../lib/limited";
import { filterMenuProducts } from "../lib/menu-search";
import { useOrderCounts } from "../lib/order-counts";
import { formatProductName, isTemperatureProduct } from "../lib/order-options";
import { builtInNormalCocktail } from "../lib/sample-data";
import { loadStoredChoice, saveStoredChoice } from "../lib/stored-choice";
import { validateTableNumber } from "../lib/validation";
import {
  categoryLabels,
  orderInstanceLabels,
  productCategories,
  type OrderOptions,
  type Product,
  type ProductCategory,
} from "../types";

type Sort = "default" | "name" | "category" | "popular";
type View = ProductView;
const VIEW_KEY = "barmisaki-product-view";
const RANKING_SIZE = 5;

const shortCategory: Record<ProductCategory, string> = {
  ...categoryLabels,
  normal_cocktail: "ノーマル",
  original_cocktail: "オリジナル",
};

export const OrderPage = () => {
  const { profile, products, orders, placeCart, ready, serviceDayStart } = useData();
  const cart = useCart();
  const navigate = useNavigate();
  const [category, setCategory] = useState<ProductCategory | "all">("all");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<Sort>("default");
  // Photos lead by default; the list view is for finding items quickly.
  const [view, setView] = useState<View>(() => {
    const saved = loadStoredChoice(VIEW_KEY, (value) => value === "compact" || value === "image");
    if (saved === "compact" || saved === "image") return saved;
    return window.matchMedia?.("(max-width: 860px)").matches ? "compact" : "image";
  });
  const [choosing, setChoosing] = useState<Product | null>(null);
  const [ticketOpen, setTicketOpen] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [receipt, setReceipt] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [announce, setAnnounce] = useState("");
  const searchInput = useRef<HTMLInputElement>(null);
  const rankingTrack = useRef<HTMLDivElement>(null);
  const [rankingEdges, setRankingEdges] = useState({ start: true, end: false });
  const sending = useRef(false);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        if (document.querySelector('[role="dialog"]')) return;
        event.preventDefault();
        searchInput.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const menu = useMemo(
    () => (products.some((item) => item.category === "normal_cocktail") ? products : [builtInNormalCocktail, ...products]),
    [products],
  );

  // Limited items in their period lead the page. serviceDayStart changes at 05:00, which re-checks the dates.
  const featured = useMemo(() => {
    void serviceDayStart;
    return menu.filter((item) => item.isAvailable && limitedState(item) === "active");
  }, [menu, serviceDayStart]);

  // Popularity counts every order placed so far, not just today's.
  const orderCounts = useOrderCounts(menu, orders, ready);

  const ranking = useMemo(
    () =>
      menu
        .filter((item) => item.isAvailable && (orderCounts.get(item.id) ?? 0) > 0)
        .sort((a, b) => (orderCounts.get(b.id) ?? 0) - (orderCounts.get(a.id) ?? 0))
        .slice(0, RANKING_SIZE),
    [menu, orderCounts],
  );

  const categoryCounts = useMemo(() => {
    const counts = new Map<ProductCategory | "all", number>();
    counts.set("all", menu.length);
    menu.forEach((item) => counts.set(item.category, (counts.get(item.category) ?? 0) + 1));
    return counts;
  }, [menu]);

  const visible = useMemo(() => {
    const items = filterMenuProducts(menu, category, search, { includeUnavailable: true });
    let sorted = items;
    if (sort === "name") sorted = [...items].sort((a, b) => a.name.localeCompare(b.name, "ja"));
    if (sort === "category") {
      sorted = [...items].sort(
        (a, b) => productCategories.indexOf(a.category) - productCategories.indexOf(b.category) || a.name.localeCompare(b.name, "ja"),
      );
    }
    if (sort === "popular") sorted = [...items].sort((a, b) => (orderCounts.get(b.id) ?? 0) - (orderCounts.get(a.id) ?? 0));
    // Sold-out items stay visible for reference but sink below what can be ordered.
    return [...sorted.filter((item) => item.isAvailable), ...sorted.filter((item) => !item.isAvailable)];
  }, [menu, category, search, sort, orderCounts]);

  const inCart = useMemo(() => {
    const counts = new Map<string, number>();
    cart.items.forEach((item) => counts.set(item.product.id, (counts.get(item.product.id) ?? 0) + item.quantity));
    return counts;
  }, [cart.items]);

  const addToTicket = useCallback(
    (product: Product, options: OrderOptions = {}, quantity = 1) => {
      cart.add(product, options, quantity);
      setAnnounce(`${formatProductName(product.name, options)}を${quantity}点追加しました`);
    },
    [cart],
  );

  const choose = useCallback(
    (product: Product) => {
      if (!product.isAvailable) return;
      if (!profile) {
        navigate("/account", { state: { notice: "注文する前に、アカウントで名前を登録してください。" } });
        return;
      }
      if (isTemperatureProduct(product.name) || product.category === "normal_cocktail") {
        setChoosing(product);
        return;
      }
      addToTicket(product);
    },
    [profile, navigate, addToTicket],
  );

  const updateRankingEdges = useCallback(() => {
    const track = rankingTrack.current;
    if (!track) return;
    setRankingEdges({
      start: track.scrollLeft <= 2,
      // Snap stops one gap short of the far edge, so allow that much slack.
      end: track.scrollLeft + track.clientWidth >= track.scrollWidth - 24,
    });
  }, []);

  // Recheck the arrows once the ranking has laid out, and when the window resizes.
  useEffect(() => {
    const frame = window.requestAnimationFrame(updateRankingEdges);
    window.addEventListener("resize", updateRankingEdges);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("resize", updateRankingEdges);
    };
  }, [ranking.length, updateRankingEdges]);

  /** Scroll the ranking by one card. */
  const scrollRanking = (direction: number) => {
    const track = rankingTrack.current;
    if (!track) return;
    const card = track.querySelector<HTMLElement>(".ranking-item");
    const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
    const distance = card ? card.offsetWidth + gap : track.clientWidth * 0.8;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    track.scrollBy({ left: direction * distance, behavior: reduce ? "auto" : "smooth" });
  };

  const changeView = (next: View) => {
    setView(next);
    saveStoredChoice(VIEW_KEY, next);
  };

  const openReview = () => {
    setErrors([]);
    setReceipt("");
    setTicketOpen(false);
    setReviewing(true);
  };

  const send = async () => {
    if (sending.current) return;
    const problems = [
      !cart.instance && "インスタンスを選んでください。",
      validateTableNumber(cart.table),
      !cart.quantity && "商品を追加してください。",
    ].filter((value): value is string => Boolean(value));
    if (problems.length || !cart.instance) {
      setErrors(problems);
      return;
    }
    sending.current = true;
    setBusy(true);
    setErrors([]);
    try {
      const number = await placeCart(cart.items, cart.instance, cart.table);
      setReceipt(number);
      cart.clear();
    } catch (reason) {
      setErrors([reason instanceof Error ? reason.message : "送信できませんでした。もう一度お試しください。"]);
    } finally {
      sending.current = false;
      setBusy(false);
    }
  };

  const closeReview = () => {
    setReviewing(false);
    setReceipt("");
    setErrors([]);
  };

  return (
    <div className="order-screen">
      <div className="order-layout">
        <div className="catalog">
          {ready && <HeroSlider items={featured} onChoose={choose} />}

          {ready && ranking.length > 0 && (
            <section className="section section-ranking" aria-labelledby="ranking-title">
              <h2 className="section-title" id="ranking-title">
                RANKING<span>人気ランキング</span>
              </h2>
              <div className="ranking-rail">
                <button
                  type="button"
                  className="rail-arrow is-prev"
                  aria-label="前の順位へ"
                  disabled={rankingEdges.start}
                  onClick={() => scrollRanking(-1)}
                >
                  <ChevronLeft />
                </button>
                <div
                  ref={rankingTrack}
                  className="ranking-track"
                  tabIndex={0}
                  aria-label="ランキング。横にスクロールできます"
                  onScroll={updateRankingEdges}
                >
                  {ranking.map((product, i) => (
                    <div key={product.id} className="ranking-item">
                      <ProductTile product={product} view="image" rank={i + 1} inCart={inCart.get(product.id) ?? 0} onChoose={choose} />
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  className="rail-arrow is-next"
                  aria-label="次の順位へ"
                  disabled={rankingEdges.end}
                  onClick={() => scrollRanking(1)}
                >
                  <ChevronRight />
                </button>
              </div>
            </section>
          )}

          <section className="section section-menu" aria-labelledby="menu-title">
            <h2 className="section-title" id="menu-title">
              MENU<span>メニュー</span>
            </h2>
            <div className="menu-toolbar">
              <div className="category-tabs" role="group" aria-label="カテゴリー">
                {(["all", ...productCategories] as const).map((value) => (
                  <button key={value} type="button" aria-pressed={category === value} onClick={() => setCategory(value)}>
                    <span className="tab-en" aria-hidden="true">
                      {value === "all" ? "ALL" : categoryEn[value]}
                    </span>
                    <span className="tab-ja">
                      {value === "all" ? "すべて" : shortCategory[value]}
                      <small>{categoryCounts.get(value) ?? 0}</small>
                    </span>
                  </button>
                ))}
              </div>
              <div className="menu-tools">
                <label className="search">
                  <Search />
                  <input
                    ref={searchInput}
                    className="input"
                    type="search"
                    aria-label="商品を検索"
                    placeholder="商品を検索"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                  />
                </label>
                <select className="input" aria-label="並び順" value={sort} onChange={(event) => setSort(event.target.value as Sort)}>
                  <option value="default">登録順</option>
                  <option value="popular">よく出る順</option>
                  <option value="name">名前順</option>
                  <option value="category">カテゴリー順</option>
                </select>
                <div className="view-toggle" role="group" aria-label="表示方法">
                  <button type="button" aria-pressed={view === "image"} onClick={() => changeView("image")}>
                    <LayoutGrid />
                    写真
                  </button>
                  <button type="button" aria-pressed={view === "compact"} onClick={() => changeView("compact")}>
                    <List />
                    リスト
                  </button>
                </div>
                <span className="menu-count">
                  {search ? `「${search}」` : ""}
                  {visible.length}品
                </span>
              </div>
            </div>

            {!ready ? (
              <div className="loading" role="status">
                <i aria-hidden="true" />
                メニューを読み込んでいます
              </div>
            ) : visible.length ? (
              <div className={view === "image" ? "product-grid" : "product-list"}>
                {visible.map((product) => (
                  <ProductTile key={product.id} product={product} view={view} inCart={inCart.get(product.id) ?? 0} onChoose={choose} />
                ))}
              </div>
            ) : (
              <div className="empty">
                <SearchX />
                <strong>該当する商品がありません</strong>
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    setSearch("");
                    setCategory("all");
                  }}
                >
                  条件をクリア
                </button>
              </div>
            )}
          </section>
        </div>
        <Ticket onConfirm={openReview} />
      </div>

      <button type="button" className="ticket-bar" onClick={() => setTicketOpen(true)}>
        <ReceiptText />
        <span className="label">
          伝票を見る
          <span className="meta">{cart.table ? `テーブル${cart.table}` : "テーブル未選択"}</span>
        </span>
        <b aria-label={`${cart.quantity}点`}>{cart.quantity}点</b>
      </button>

      <p className="sr-only" role="status" aria-live="polite">
        {announce}
      </p>

      {ticketOpen && (
        <Sheet title="伝票" onClose={() => setTicketOpen(false)}>
          <Ticket onConfirm={openReview} />
        </Sheet>
      )}

      {choosing && (
        <OptionSheet
          product={choosing}
          onClose={() => setChoosing(null)}
          onAdd={(options, quantity) => {
            addToTicket(choosing, options, quantity);
            setChoosing(null);
          }}
        />
      )}

      {reviewing && (
        <Sheet
          title={receipt ? "注文を受け付けました" : "注文内容の確認"}
          onClose={closeReview}
          footer={
            receipt ? (
              <button type="button" className="btn btn-primary btn-lg" onClick={closeReview}>
                続けて注文する
              </button>
            ) : (
              <>
                <button type="button" className="btn" onClick={closeReview}>
                  戻る
                </button>
                <button type="button" className="btn btn-primary btn-lg" disabled={busy} onClick={() => void send()}>
                  {busy ? "送信中…" : "この内容で注文する"}
                </button>
              </>
            )
          }
        >
          {receipt ? (
            <div className="success" role="status">
              <span className="success-mark">
                <Check />
              </span>
              <span className="muted">受付番号</span>
              <strong className="success-number">#{receipt}</strong>
              <span className="muted">注文管理に届きました。</span>
            </div>
          ) : (
            <>
              <div className="review-summary">
                <div>
                  <span>インスタンス</span>
                  <b>{cart.instance ? orderInstanceLabels[cart.instance] : "未選択"}</b>
                </div>
                <div>
                  <span>テーブル</span>
                  <b>{cart.table || "未選択"}</b>
                </div>
                <div>
                  <span>合計</span>
                  <b>{cart.quantity}点</b>
                </div>
              </div>
              <ul className="review-list">
                {cart.items.map((item) => (
                  <li key={item.id} className="review-row">
                    <strong>{formatProductName(item.product.name, item.options)}</strong>
                    <b>×{item.quantity}</b>
                    {item.product.category === "normal_cocktail" && <OptionChips options={item.options} />}
                  </li>
                ))}
              </ul>
              {errors.length > 0 && (
                <div className="form-errors" role="alert">
                  {errors.map((error) => (
                    <span key={error}>{error}</span>
                  ))}
                </div>
              )}
            </>
          )}
        </Sheet>
      )}
    </div>
  );
};
