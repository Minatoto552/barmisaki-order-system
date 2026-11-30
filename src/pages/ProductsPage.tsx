import { Copy, GlassWater, PackageOpen, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { ProductEditor, type EditorMode } from "../components/ProductEditor";
import { Sheet } from "../components/Sheet";
import { useData } from "../lib/data";
import { formatPeriod, limitedState } from "../lib/limited";
import { categoryLabels, productCategories, type Product, type ProductCategory } from "../types";

const dateOf = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString("ja-JP", { month: "numeric", day: "numeric" });
};

const limitedLabel = { upcoming: "掲載前", active: "掲載中", ended: "掲載終了" } as const;

const LimitedTag = ({ product }: { product: Product }) => {
  const state = limitedState(product);
  if (state === "none" || !product.limitedFrom || !product.limitedUntil) return null;
  return (
    <span className={`limited-tag is-${state}`}>
      期間限定 {formatPeriod(product.limitedFrom, product.limitedUntil)}・{limitedLabel[state]}
    </span>
  );
};

const Thumb = ({ product }: { product: Product }) => {
  const [broken, setBroken] = useState(false);
  return (
    <span className="product-thumb" aria-hidden="true">
      {product.imageUrl && !broken ? (
        <img src={product.imageUrl} alt="" loading="lazy" decoding="async" onError={() => setBroken(true)} />
      ) : (
        <GlassWater />
      )}
    </span>
  );
};

export const ProductsPage = () => {
  const { products, profile, deleteProduct, ready } = useData();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<ProductCategory | "all">("all");
  const [editing, setEditing] = useState<{ mode: EditorMode; product?: Product } | null>(() =>
    params.get("create") ? { mode: "create" } : null,
  );
  const [removing, setRemoving] = useState<Product | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (params.get("create")) setParams({}, { replace: true });
  }, [params, setParams]);

  useEffect(() => {
    if (!message) return undefined;
    const timer = window.setTimeout(() => setMessage(""), 4000);
    return () => window.clearTimeout(timer);
  }, [message]);

  const visible = useMemo(() => {
    const query = search.trim().normalize("NFKC").toLowerCase();
    return products.filter(
      (item) =>
        (category === "all" || item.category === category) &&
        (!query || item.name.normalize("NFKC").toLowerCase().includes(query)),
    );
  }, [products, search, category]);

  const open = (mode: EditorMode, product?: Product) => {
    setError("");
    setEditing({ mode, product });
  };

  const confirmRemove = async () => {
    if (!removing || busy) return;
    setBusy(true);
    setError("");
    try {
      await deleteProduct(removing.id, removing.updatedAt);
      setMessage(`「${removing.name}」を削除しました`);
      setRemoving(null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "削除できませんでした。");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page">
      <div className="page-bar admin-bar">
        <h1 className="page-title">商品管理</h1>
        <label className="search">
          <Search />
          <input
            className="input"
            type="search"
            aria-label="商品を検索"
            placeholder="商品名で検索"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        <select className="input" style={{ width: "auto" }} aria-label="カテゴリー" value={category} onChange={(event) => setCategory(event.target.value as ProductCategory | "all")}>
          <option value="all">すべてのカテゴリー</option>
          {productCategories.map((value) => (
            <option key={value} value={value}>
              {categoryLabels[value]}
            </option>
          ))}
        </select>
        <button type="button" className="btn btn-primary" onClick={() => open("create")}>
          <Plus />
          商品を追加
        </button>
      </div>
      {!profile && (
        <p className="notice" style={{ marginBottom: 12 }}>
          商品の追加・編集には、<Link to="/account">アカウントで名前の登録</Link>が必要です。
        </p>
      )}
      {message && (
        <p className="notice" role="status" style={{ marginBottom: 12 }}>
          {message}
        </p>
      )}
      {error && !removing && (
        <p className="form-errors" role="alert" style={{ marginBottom: 12 }}>
          {error}
        </p>
      )}
      {!ready ? (
        <div className="loading" role="status">
          <i aria-hidden="true" />
          商品を読み込んでいます
        </div>
      ) : visible.length ? (
        <div className="admin-list" role="table" aria-label="商品一覧">
          <div className="admin-row is-head" role="row">
            <span role="columnheader" aria-label="画像" />
            <span role="columnheader">商品</span>
            <span role="columnheader">カテゴリー</span>
            <span role="columnheader" className="admin-author">登録者</span>
            <span role="columnheader">更新</span>
            <span role="columnheader" aria-label="操作" />
          </div>
          {visible.map((product) => (
            <div key={product.id} className="admin-row" role="row">
              <span role="cell">
                <Thumb product={product} />
              </span>
              <span role="cell" className="admin-name">
                <strong>{product.name}</strong>
                <LimitedTag product={product} />
                {!product.isAvailable && <small>販売停止中</small>}
              </span>
              <span role="cell" className="category-pill">
                {categoryLabels[product.category]}
              </span>
              <span role="cell" className="admin-meta admin-author">
                {product.creatorName}
              </span>
              <span role="cell" className="admin-meta admin-updated">
                {dateOf(product.updatedAt)}
              </span>
              <span role="cell" className="admin-actions">
                <button type="button" className="btn" aria-label={`${product.name}を編集`} onClick={() => open("edit", product)}>
                  <Pencil />
                  編集
                </button>
                <button type="button" className="btn btn-quiet" aria-label={`${product.name}を複製`} onClick={() => open("duplicate", product)}>
                  <Copy />
                  複製
                </button>
                <button
                  type="button"
                  className="btn btn-quiet"
                  aria-label={`${product.name}を削除`}
                  onClick={() => {
                    setError("");
                    setRemoving(product);
                  }}
                >
                  <Trash2 />
                  削除
                </button>
              </span>
            </div>
          ))}
        </div>
      ) : (
        <div className="empty">
          <PackageOpen />
          <strong>{products.length ? "条件に合う商品がありません" : "まだ商品がありません"}</strong>
        </div>
      )}

      {editing && (
        <ProductEditor
          mode={editing.mode}
          product={editing.product}
          onClose={() => setEditing(null)}
          onSaved={(text) => {
            setEditing(null);
            setMessage(text);
          }}
        />
      )}

      {removing && (
        <Sheet
          title="商品を削除"
          onClose={() => setRemoving(null)}
          footer={
            <>
              <button type="button" className="btn" onClick={() => setRemoving(null)}>
                やめる
              </button>
              <button type="button" className="btn btn-danger" disabled={busy} onClick={() => void confirmRemove()}>
                <Trash2 />
                {busy ? "削除中…" : "削除する"}
              </button>
            </>
          }
        >
          <p>
            「<strong>{removing.name}</strong>」をメニューから削除します。受付済みの注文には影響しません。
          </p>
          {error && (
            <p className="form-errors" role="alert">
              {error}
            </p>
          )}
        </Sheet>
      )}
    </div>
  );
};
