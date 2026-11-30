import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { useOrderCounts } from "./order-counts";
import type { Order, Product } from "../types";

const services = vi.hoisted(() => vi.fn());
vi.mock("./firebase", () => ({ getFirebaseServices: services }));

const product = (id: string) => ({ id, name: id, category: "juice", imageUrl: "", isAvailable: true }) as Product;
const order = (productId: string) => ({ productId }) as Order;

afterEach(() => services.mockReset());

describe("注文数の累計", () => {
  it("Firebase がなければ読み込み済みの注文を数える", async () => {
    services.mockResolvedValue({ db: null, firestoreApi: null });
    const { result } = renderHook(() => useOrderCounts([product("a"), product("b")], [order("a"), order("a"), order("b")], true));
    expect(result.current.get("a")).toBe(2);
    expect(result.current.get("b")).toBe(1);
  });

  it("Firebase では商品ごとの件数をサーバーに問い合わせる", async () => {
    const totals: Record<string, number> = { a: 120, b: 7 };
    const firestoreApi = {
      collection: vi.fn(() => "orders"),
      where: vi.fn((_field: string, _op: string, id: string) => id),
      query: vi.fn((_collection: string, id: string) => id),
      getCountFromServer: vi.fn(async (id: string) => ({ data: () => ({ count: totals[id] }) })),
    };
    services.mockResolvedValue({ db: {}, firestoreApi });
    const { result } = renderHook(() => useOrderCounts([product("a"), product("b")], [order("b")], true));
    await waitFor(() => expect(result.current.get("a")).toBe(120));
    expect(result.current.get("b")).toBe(7);
    expect(firestoreApi.getCountFromServer).toHaveBeenCalledTimes(2);
  });

  it("件数を読めなければ、読み込み済みの注文で数え続ける", async () => {
    const firestoreApi = {
      collection: vi.fn(),
      where: vi.fn(),
      query: vi.fn(),
      getCountFromServer: vi.fn(async () => {
        throw new Error("permission-denied");
      }),
    };
    services.mockResolvedValue({ db: {}, firestoreApi });
    const { result } = renderHook(() => useOrderCounts([product("a")], [order("a")], true));
    await waitFor(() => expect(firestoreApi.getCountFromServer).toHaveBeenCalled());
    expect(result.current.get("a")).toBe(1);
  });
});
