import { Minus, Plus, ReceiptText, X } from "lucide-react";

import { useCart } from "../lib/cart-context";
import { formatProductName } from "../lib/order-options";
import { TABLE_NUMBERS } from "../lib/table-numbers";
import { orderInstanceLabels, orderInstances } from "../types";
import { OptionChips } from "./OptionChips";

/**
 * The order slip as a full-height panel: instance and table on top, the item
 * list takes the remaining height and scrolls, and the confirm button stays at
 * the bottom.
 */
export const Ticket = ({ onConfirm }: { onConfirm: () => void }) => {
  const { items, table, instance, quantity, setTable, setInstance, change } = useCart();
  const missing = [!instance && "インスタンス", !table && "テーブル"].filter(Boolean).join("と");

  return (
    <section className="ticket" aria-label="伝票">
      <header className="ticket-head">
        <h2>
          <span className="slip-en" aria-hidden="true">
            ORDER SLIP
          </span>
          伝票
        </h2>
        <span className="ticket-total" aria-label={`合計 ${quantity}点`}>
          <b>{quantity}</b>点
        </span>
      </header>
      <div className="ticket-settings">
        <div className="ticket-field">
          <span className="ticket-label">
            インスタンス{!instance && <span className="required">未選択</span>}
          </span>
          <div className="instance-choice" role="group" aria-label="インスタンス">
            {orderInstances.map((value) => (
              <button key={value} type="button" aria-pressed={instance === value} onClick={() => setInstance(value)}>
                {orderInstanceLabels[value]}
              </button>
            ))}
          </div>
        </div>
        <div className="ticket-field">
          <span className="ticket-label">
            テーブル{!table && <span className="required">未選択</span>}
          </span>
          <div className="table-grid" role="group" aria-label="テーブル番号">
            {TABLE_NUMBERS.map((number) => (
              <button
                key={number}
                type="button"
                aria-pressed={table === number}
                aria-label={`テーブル ${number}`}
                onClick={() => setTable(number)}
              >
                {number}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="ticket-items">
        {items.length ? (
          <ul>
            {items.map((item) => {
              const label = formatProductName(item.product.name, item.options);
              return (
                <li key={item.id} className="ticket-line">
                  <div className="ticket-line-main">
                    <strong>{label}</strong>
                    {item.product.category === "normal_cocktail" && <OptionChips options={item.options} />}
                  </div>
                  <div className="ticket-line-controls">
                    <div className="stepper" role="group" aria-label={`${label}の数量`}>
                      <button
                        type="button"
                        aria-label="1つ減らす"
                        disabled={item.quantity <= 1}
                        onClick={() => change(item.id, item.quantity - 1)}
                      >
                        <Minus />
                      </button>
                      <output>{item.quantity}</output>
                      <button
                        type="button"
                        aria-label="1つ増やす"
                        disabled={item.quantity >= 99}
                        onClick={() => change(item.id, item.quantity + 1)}
                      >
                        <Plus />
                      </button>
                    </div>
                    <button
                      type="button"
                      className="line-remove"
                      aria-label={`${label}を伝票から削除`}
                      onClick={() => change(item.id, 0)}
                    >
                      <X />
                      削除
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="ticket-empty">
            <ReceiptText />
            <span>商品を選ぶと、ここに追加されます</span>
          </div>
        )}
      </div>
      <footer className="ticket-foot">
        {quantity > 0 && missing && (
          <span className="ticket-hint" role="status">
            {missing}を選んでください
          </span>
        )}
        <button type="button" className="btn btn-primary btn-lg btn-block" disabled={!quantity} onClick={onConfirm}>
          注文内容を確認
        </button>
      </footer>
    </section>
  );
};
