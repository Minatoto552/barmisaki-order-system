import { ClipboardList } from "lucide-react";
import { useCallback, useMemo, useState } from "react";

import { OrderCard } from "../components/OrderCard";
import { RecipeSheet } from "../components/RecipeSheet";
import { useData } from "../lib/data";
import { groupOrdersByCart, type OrderGroup } from "../lib/order-groups";
import { playInteractionSound } from "../lib/notification-sounds";
import { useMediaQuery } from "../lib/use-media-query";
import { orderInstanceLabels, orderStatusLabels, orderStatuses, type Order, type OrderStatus } from "../types";

type InstanceFilter = "first" | "second" | "legacy";

const emptyText: Record<OrderStatus, string> = {
  pending: "新しい注文はありません",
  preparing: "調理中の注文はありません",
  completed: "今日の提供済みはまだありません",
};

export const BoardPage = () => {
  const { uid, isStaff, orders, updateOrder, serviceDayStart, ready } = useData();
  const wide = useMediaQuery("(min-width: 1181px)");
  const [instance, setInstance] = useState<InstanceFilter>("first");
  const [status, setStatus] = useState<OrderStatus>("pending");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [recipe, setRecipe] = useState<Order | null>(null);

  const groups = useMemo(
    () =>
      groupOrdersByCart(
        orders.filter((order) => (isStaff || order.orderedBy === uid) && Date.parse(order.createdAt) >= serviceDayStart),
      ),
    [orders, isStaff, uid, serviceDayStart],
  );

  const instanceCounts = useMemo(
    () => ({
      first: groups.filter((group) => group.instance === "first" && group.status !== "completed").length,
      second: groups.filter((group) => group.instance === "second" && group.status !== "completed").length,
      legacy: groups.filter((group) => !group.instance).length,
    }),
    [groups],
  );

  const byStatus = useMemo(() => {
    const scoped = groups.filter((group) => (instance === "legacy" ? !group.instance : group.instance === instance));
    const result: Record<OrderStatus, OrderGroup[]> = { pending: [], preparing: [], completed: [] };
    scoped.forEach((group) => result[group.status].push(group));
    result.pending.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    result.preparing.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    result.completed.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return result;
  }, [groups, instance]);

  const move = useCallback(
    async (group: OrderGroup, next: OrderStatus) => {
      setBusy(group.id);
      setError("");
      try {
        await Promise.all(group.orders.filter((order) => order.status !== next).map((order) => updateOrder(order.id, next)));
        playInteractionSound();
        // On phones, follow the work: starting an order shows the cooking list,
        // and serving one returns to the waiting list for the next order.
        if (!wide && next === "preparing") setStatus("preparing");
        if (!wide && next === "completed") setStatus("pending");
      } catch {
        setError("状態を更新できませんでした。接続を確認して、もう一度お試しください。");
      } finally {
        setBusy(null);
      }
    },
    [updateOrder, wide],
  );

  const onMove = useCallback((group: OrderGroup, next: OrderStatus) => void move(group, next), [move]);

  const list = (key: OrderStatus) =>
    byStatus[key].length ? (
      byStatus[key].map((group) => (
        <OrderCard key={group.id} group={group} canAct={isStaff} busy={busy === group.id} onMove={onMove} onRecipe={setRecipe} />
      ))
    ) : (
      <p className="column-empty">{emptyText[key]}</p>
    );

  return (
    <div className="page">
      <div className="page-bar board-bar">
        <h1 className="page-title">{isStaff ? "注文管理" : "注文状況"}</h1>
        <div className="segmented" role="tablist" aria-label="インスタンス">
          {(["first", "second"] as const).map((value) => (
            <button key={value} type="button" role="tab" aria-selected={instance === value} onClick={() => setInstance(value)}>
              {orderInstanceLabels[value]}
              <span className="seg-count">{instanceCounts[value]}</span>
            </button>
          ))}
          {instanceCounts.legacy > 0 && (
            <button type="button" role="tab" aria-selected={instance === "legacy"} onClick={() => setInstance("legacy")}>
              旧注文
              <span className="seg-count">{instanceCounts.legacy}</span>
            </button>
          )}
        </div>
      </div>
      {/* Phones show one status at a time; these buttons stay at the top while the list scrolls. */}
      {!wide && (
        <div className="status-switch" role="tablist" aria-label="作成状況">
          {orderStatuses.map((value) => (
            <button
              key={value}
              type="button"
              role="tab"
              className={value}
              aria-selected={status === value}
              onClick={() => setStatus(value)}
            >
              <span className="status-switch-label">
                <span className={`status-mark ${value}`} aria-hidden="true" />
                {orderStatusLabels[value]}
              </span>
              <b className="status-switch-count">{byStatus[value].length}</b>
            </button>
          ))}
        </div>
      )}
      {error && (
        <p className="form-errors board-error" role="alert">
          {error}
        </p>
      )}
      {!ready ? (
        <div className="loading" role="status">
          <i aria-hidden="true" />
          注文を読み込んでいます
        </div>
      ) : !groups.length ? (
        <div className="empty">
          <ClipboardList />
          <strong>今日の注文はまだありません</strong>
          <span>注文が入ると、ここに自動で表示されます。</span>
        </div>
      ) : wide ? (
        <div className="board-columns">
          {orderStatuses.map((key) => (
            <section key={key} className="board-column" aria-label={orderStatusLabels[key]}>
              <h2 className="column-head">
                <span className={`status-mark ${key}`} aria-hidden="true" />
                {orderStatusLabels[key]}
                <span className="count">{byStatus[key].length}</span>
              </h2>
              <div className="column-list">{list(key)}</div>
            </section>
          ))}
        </div>
      ) : (
        <div className="board-single" role="tabpanel" aria-label={orderStatusLabels[status]}>
          {list(status)}
        </div>
      )}
      {recipe && <RecipeSheet order={recipe} onClose={() => setRecipe(null)} />}
    </div>
  );
};
