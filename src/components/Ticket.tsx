import { Minus, Plus, ReceiptText, Trash2 } from "lucide-react";

import { useCart } from "../lib/cart-context";
import { formatProductName } from "../lib/order-options";
import { TABLE_NUMBERS } from "../lib/table-numbers";
import { orderInstanceLabels, orderInstances } from "../types";
import { OptionChips } from "./OptionChips";

/** The order slip: instance, table, items, and the button that opens the confirmation. */
export const Ticket = ({ onConfirm }: { onConfirm: () => void }) => {
  const { items, table, instance, quantity, setTable, setInstance, change } = useCart();
  const missing = [!instance && "インスタンス", !table && "テーブル"].filter(Boolean).join("と");

  return (
    <section className="ticket" aria-label="伝票">
      <header className="ticket-head">
        <h2>伝票</h2>
        <span className="ticket-total" aria-label={`合計 ${quantity}点`}>
          {quantity}点
        </span>
      </header>
      <div className="ticket-section">
        <span className="ticket-label">
          インスタンス {!instance && <span className="required">必須</span>}
        </span>
        <div className="segmented" role="group" aria-label="インスタンス">
          {orderInstances.map((value) => (
            <button key={value} type="button" aria-pressed={instance === value} onClick={() => setInstance(value)}>
              {orderInstanceLabels[value]}
            </button>
          ))}
        </div>
      </div>
      <div className="ticket-section">
        <span className="ticket-label">
          テーブル {!table && <span className="required">必須</span>}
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
      <div className="ticket-items">
        {items.length ? (
          <ul>
            {items.map((item) => (
              <li key={item.id} className="ticket-line">
                <strong>{formatProductName(item.product.name, item.options)}</strong>
                <div className="ticket-line-actions">
                  <div className="stepper" role="group" aria-label={`${item.product.name}の数量`}>
                    <button
                      type="button"
                      aria-label={item.quantity <= 1 ? "削除" : "1つ減らす"}
                      onClick={() => change(item.id, item.quantity - 1)}
                    >
                      {item.quantity <= 1 ? <Trash2 /> : <Minus />}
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
                </div>
                {item.product.category === "normal_cocktail" && <OptionChips options={item.options} />}
              </li>
            ))}
          </ul>
        ) : (
          <div className="ticket-empty">
            <ReceiptText />
            <span>商品をタップすると、ここに追加されます</span>
          </div>
        )}
      </div>
      <footer className="ticket-foot">
        {quantity > 0 && missing && <span className="ticket-hint">{missing}を選んでください</span>}
        <button type="button" className="btn btn-primary btn-lg btn-block" disabled={!quantity} onClick={onConfirm}>
          注文内容を確認
        </button>
      </footer>
    </section>
  );
};
