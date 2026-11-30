import { useEffect, useMemo, useState } from "react";

import { getFirebaseServices } from "./firebase";
import type { Order, Product } from "../types";

const REFRESH_MS = 10 * 60 * 1000;

/**
 * All-time order counts per product, for the popularity ranking.
 *
 * The live order listener only holds today's orders, so with Firebase this asks
 * the server for one count per product. Count queries return a number without
 * downloading order documents, and they refresh every ten minutes. Until they
 * arrive, or without Firebase (demo mode), the orders already loaded are counted.
 */
export const useOrderCounts = (products: Product[], loadedOrders: Order[], enabled: boolean): Map<string, number> => {
  const [remote, setRemote] = useState<Map<string, number> | null>(null);
  const ids = useMemo(() => products.map((item) => item.id).sort().join(","), [products]);

  useEffect(() => {
    if (!enabled || !ids) return undefined;
    let cancelled = false;
    const load = async () => {
      const { db, firestoreApi } = await getFirebaseServices();
      if (!db || !firestoreApi || cancelled) return;
      const { collection, getCountFromServer, query, where } = firestoreApi;
      try {
        const entries = await Promise.all(
          ids.split(",").map(async (id) => {
            const snapshot = await getCountFromServer(query(collection(db, "orders"), where("productId", "==", id)));
            return [id, snapshot.data().count] as const;
          }),
        );
        if (!cancelled) setRemote(new Map(entries));
      } catch {
        // Keep the previous counts (or the loaded orders) if a count cannot be read.
      }
    };
    void load();
    const timer = window.setInterval(() => void load(), REFRESH_MS);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [enabled, ids]);

  const local = useMemo(() => {
    const counts = new Map<string, number>();
    loadedOrders.forEach((order) => counts.set(order.productId, (counts.get(order.productId) ?? 0) + 1));
    return counts;
  }, [loadedOrders]);

  return remote ?? local;
};
