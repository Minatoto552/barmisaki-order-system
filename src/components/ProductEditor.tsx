import { ImagePlus } from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";

import { useData } from "../lib/data";
import { serviceDate, validateLimitedPeriod } from "../lib/limited";
import { ACCEPTED_IMAGE_TYPES, validateProduct } from "../lib/validation";
import { categoryLabels, productCategories, type Product, type ProductCategory } from "../types";
import { Sheet } from "./Sheet";

export type EditorMode = "create" | "edit" | "duplicate";

interface ProductEditorProps {
  mode: EditorMode;
  product?: Product;
  onClose: () => void;
  onSaved: (message: string) => void;
}

const titles: Record<EditorMode, string> = { create: "商品を追加", edit: "商品を編集", duplicate: "商品を複製" };

/** Create, edit, or duplicate a menu item. Images are optional. */
export const ProductEditor = ({ mode, product, onClose, onSaved }: ProductEditorProps) => {
  const { addProduct, updateProduct, duplicateProduct } = useData();
  const [category, setCategory] = useState<ProductCategory>(product?.category ?? "original_cocktail");
  const [name, setName] = useState(mode === "duplicate" && product ? `${product.name}（コピー）` : product?.name ?? "");
  const [recipe, setRecipe] = useState(product && "recipe" in product ? product.recipe ?? "" : "");
  const [image, setImage] = useState<File | null>(null);
  const [stopped, setStopped] = useState(mode === "edit" && product?.isAvailable === false);
  const [limited, setLimited] = useState(Boolean(product?.limitedFrom && product?.limitedUntil));
  const [limitedFrom, setLimitedFrom] = useState(product?.limitedFrom ?? "");
  const [limitedUntil, setLimitedUntil] = useState(product?.limitedUntil ?? "");
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const usesRecipe = category === "original_cocktail" || category === "halloween";

  const preview = useMemo(() => (image ? URL.createObjectURL(image) : ""), [image]);
  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    const periodProblem = limited
      ? validateLimitedPeriod(limitedFrom, limitedUntil) ?? (!limitedFrom || !limitedUntil ? "掲載期間の開始日と終了日を両方入力してください。" : null)
      : null;
    const problems = [...validateProduct(category, name, image, usesRecipe ? recipe : ""), ...(periodProblem ? [periodProblem] : [])];
    setErrors(problems);
    if (problems.length) return;
    setBusy(true);
    const draft = {
      category,
      name,
      recipe: usesRecipe ? recipe : "",
      image,
      isAvailable: !stopped,
      limitedFrom: limited ? limitedFrom : "",
      limitedUntil: limited ? limitedUntil : "",
    };
    try {
      if (mode === "create") await addProduct(draft);
      else if (product && mode === "edit") await updateProduct(product.id, draft, product.updatedAt);
      else if (product) await duplicateProduct(product.id, draft, product.updatedAt);
      onSaved(mode === "create" ? `「${name.trim()}」を追加しました` : mode === "edit" ? "変更を保存しました" : `「${name.trim()}」を複製しました`);
    } catch (reason) {
      setErrors([reason instanceof Error ? reason.message : "保存できませんでした。"]);
    } finally {
      setBusy(false);
    }
  };

  const shownImage = preview || (mode !== "create" ? product?.imageUrl : "");

  return (
    <Sheet
      title={titles[mode]}
      size="wide"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn" onClick={onClose}>
            キャンセル
          </button>
          <button type="submit" form="product-editor" className="btn btn-primary btn-lg" disabled={busy}>
            {busy ? "保存中…" : "保存"}
          </button>
        </>
      }
    >
      <form id="product-editor" className="sheet-section" onSubmit={(event) => void submit(event)}>
        <label className="field">
          カテゴリー
          <select value={category} onChange={(event) => setCategory(event.target.value as ProductCategory)}>
            {productCategories.map((value) => (
              <option key={value} value={value}>
                {categoryLabels[value]}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>
            商品名 <span className="required">必須</span>
          </span>
          <input value={name} maxLength={60} onChange={(event) => setName(event.target.value)} placeholder="例：月灯りのクリームソーダ" />
        </label>
        {usesRecipe && (
          <label className="field">
            <span>
              レシピ {category === "original_cocktail" && <span className="required">必須</span>}
            </span>
            <textarea value={recipe} maxLength={2000} onChange={(event) => setRecipe(event.target.value)} placeholder="材料・分量・作り方" />
          </label>
        )}
        {mode === "edit" && (
          <label className="check">
            <input type="checkbox" checked={stopped} onChange={(event) => setStopped(event.target.checked)} />
            販売停止
          </label>
        )}
        <fieldset className="limited-field">
          <label className="check">
            <input
              type="checkbox"
              checked={limited}
              onChange={(event) => {
                setLimited(event.target.checked);
                if (event.target.checked && !limitedFrom) setLimitedFrom(serviceDate());
              }}
            />
            期間限定メニューにする
          </label>
          {limited && (
            <div className="period-inputs">
              <label className="field">
                掲載開始日
                <input type="date" value={limitedFrom} onChange={(event) => setLimitedFrom(event.target.value)} />
              </label>
              <label className="field">
                掲載終了日
                <input type="date" value={limitedUntil} min={limitedFrom || undefined} onChange={(event) => setLimitedUntil(event.target.value)} />
              </label>
              <small className="period-note">掲載期間中は、注文画面の最初のスライドに自動で表示されます（日付は朝5時に切り替わります）。</small>
            </div>
          )}
        </fieldset>
        <div className="field">
          画像（任意）
          <div className="image-input">
            <span className="preview">{shownImage ? <img src={shownImage} alt="" /> : <ImagePlus />}</span>
            <span>
              <input
                type="file"
                accept={ACCEPTED_IMAGE_TYPES.join(",")}
                aria-label="商品画像を選ぶ"
                onChange={(event) => setImage(event.target.files?.[0] ?? null)}
              />
              <small>JPEG・PNG・WebP・GIF、5MBまで</small>
            </span>
          </div>
        </div>
        {errors.length > 0 && (
          <div className="form-errors" role="alert">
            {errors.map((error) => (
              <span key={error}>{error}</span>
            ))}
          </div>
        )}
      </form>
    </Sheet>
  );
};
