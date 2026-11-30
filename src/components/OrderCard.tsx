import { BookOpen, ChefHat, CircleCheck, RotateCcw, UserRound } from "lucide-react";
import { memo } from "react";

import { useClockValue } from "../lib/clock";
import type { OrderGroup } from "../lib/order-groups";
import { elapsedTone, formatElapsed, getOrderAge, summarizeOrderItems } from "../lib/order-presentation";
import { orderInstanceLabels, orderStatusLabels, type Order, type OrderStatus } from "../types";
import { OptionChips } from "./OptionChips";

const timeOf = (value: string) =>
  new Date(value).toLocaleTimeString("ja-JP", { hour: "2-digit", minute: "2-digit" });

const Elapsed = ({ createdAt }: { createdAt: string }) => {
  const value = useClockValue((now) => formatElapsed(createdAt, now));
  return <>{value}</>;
};

interface OrderCardProps {
  group: OrderGroup;
  canAct: boolean;
  busy: boolean;
  onMove: (group: OrderGroup, status: OrderStatus) => void;
  onRecipe: (order: Order) => void;
}

/** One cart as a service slip. Only the elapsed time and its color tick each second. */
export const OrderCard = memo(function OrderCard({ group, canAct, busy, onMove, onRecipe }: OrderCardProps) {
  const done = group.status === "completed";
  const tone = useClockValue((now) => (done ? "done" : elapsedTone(group.createdAt, now)));
  const isNew = useClockValue((now) => !done && getOrderAge(group.createdAt, now).isNew);
  const lines = summarizeOrderItems(group.orders);

  return (
    <article
      className={`order-card status-${group.status} tone-${tone}`}
      aria-label={`受付 ${group.receiptNumber}、テーブル ${group.tableNumber}、${orderStatusLabels[group.status]}`}
    >
      <header className="order-card-head">
        <span className="table-badge" aria-label={`テーブル ${group.tableNumber}`}>
          <small>TABLE</small>
          <b>{group.tableNumber}</b>
        </span>
        <span className="order-id">
          <strong>
            #{group.receiptNumber} {isNew && <span className="badge-new">NEW</span>}
          </strong>
          <small>
            <span className={`status-mark ${group.status}`} aria-hidden="true" />
            {orderStatusLabels[group.status]}
            <span className={`instance-tag ${group.instance ?? "legacy"}`}>
              {group.instance ? orderInstanceLabels[group.instance] : "旧注文"}
            </span>
          </small>
        </span>
        <span className={`elapsed ${tone}`}>
          {done ? timeOf(group.createdAt) : <Elapsed createdAt={group.createdAt} />}
          <small>{done ? "注文時刻" : "経過"}</small>
        </span>
      </header>
      <ul className="order-items">
        {lines.map(({ order, quantity }) => (
          <li key={order.id} className="order-item">
            <strong>{order.productName}</strong>
            <span className="qty">×{quantity}</span>
            {order.category === "normal_cocktail" && <OptionChips options={order} />}
            {(order.category === "original_cocktail" || order.category === "halloween") && order.recipe && (
              <button type="button" className="link-btn" onClick={() => onRecipe(order)}>
                <BookOpen />
                レシピを見る
              </button>
            )}
          </li>
        ))}
      </ul>
      <footer className="order-card-foot">
        <span className="who">
          <UserRound aria-hidden="true" />
          {group.ordererName}・{timeOf(group.createdAt)}
        </span>
        {canAct &&
          (group.status === "pending" ? (
            <button type="button" className="action to-preparing" disabled={busy} onClick={() => onMove(group, "preparing")}>
              <ChefHat />
              {busy ? "更新中…" : "調理を開始"}
            </button>
          ) : group.status === "preparing" ? (
            <button type="button" className="action to-completed" disabled={busy} onClick={() => onMove(group, "completed")}>
              <CircleCheck />
              {busy ? "更新中…" : "提供完了"}
            </button>
          ) : (
            <button type="button" className="btn btn-quiet" disabled={busy} onClick={() => onMove(group, "pending")}>
              <RotateCcw />
              未対応に戻す
            </button>
          ))}
      </footer>
    </article>
  );
});
