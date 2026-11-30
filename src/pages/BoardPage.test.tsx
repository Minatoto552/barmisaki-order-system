import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BoardPage } from "./BoardPage";

const now = new Date().toISOString();
const order = (id: string, patch: Record<string, unknown>) => ({
  id,
  cartId: id,
  receiptNumber: id,
  tableNumber: "1",
  instance: "first",
  productId: "p",
  productName: "ソーダ",
  productImageUrl: "",
  category: "juice",
  orderedBy: "u",
  ordererName: "テスト",
  status: "pending",
  createdAt: now,
  updatedAt: now,
  ...patch,
});

const state = vi.hoisted(() => ({ updateOrder: vi.fn() }));

vi.mock("../lib/data", () => ({
  useData: () => ({
    ...state,
    uid: "u",
    isStaff: true,
    ready: true,
    serviceDayStart: 0,
    orders: [
      order("a1", { cartId: "cart-a", receiptNumber: "1001", tableNumber: "3" }),
      order("a2", { cartId: "cart-a", receiptNumber: "1001", tableNumber: "3", productName: "サンド" }),
      order("b1", { receiptNumber: "2001", tableNumber: "5", instance: "second", status: "preparing" }),
      order("c1", { receiptNumber: "3001", tableNumber: "7", status: "completed" }),
    ],
  }),
}));

const setWide = (wide: boolean) => {
  window.matchMedia = vi.fn().mockImplementation(() => ({
    matches: wide,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
};

beforeEach(() => {
  state.updateOrder.mockReset().mockResolvedValue(undefined);
  setWide(true);
});
afterEach(cleanup);

describe("注文管理", () => {
  it("PCでは状態ごとの列に並べ、同じカートの注文をまとめて調理開始にする", async () => {
    render(<BoardPage />);
    const pending = screen.getByRole("region", { name: "未対応" });
    const card = within(pending).getByRole("article", { name: /受付 1001/ });
    expect(within(card).getByText("ソーダ")).toBeInTheDocument();
    expect(within(card).getByText("サンド")).toBeInTheDocument();
    fireEvent.click(within(card).getByRole("button", { name: "調理を開始" }));
    await waitFor(() => expect(state.updateOrder).toHaveBeenCalledTimes(2));
    expect(state.updateOrder).toHaveBeenCalledWith("a1", "preparing");
    expect(state.updateOrder).toHaveBeenCalledWith("a2", "preparing");
    expect(within(screen.getByRole("region", { name: "完了" })).getByRole("article", { name: /受付 3001/ })).toBeInTheDocument();
  });

  it("インスタンスを切り替えると、そのインスタンスの注文だけを表示する", () => {
    render(<BoardPage />);
    expect(screen.queryByRole("article", { name: /受付 2001/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("tab", { name: /第二インスタンス/ }));
    const preparing = screen.getByRole("region", { name: "対応中" });
    const card = within(preparing).getByRole("article", { name: /受付 2001/ });
    expect(within(card).getByRole("button", { name: "提供完了" })).toBeInTheDocument();
  });

  it("スマホ幅では状態タブで切り替える", () => {
    setWide(false);
    render(<BoardPage />);
    expect(screen.getByRole("article", { name: /受付 1001/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("tab", { name: /完了/ }));
    expect(screen.getByRole("article", { name: /受付 3001/ })).toBeInTheDocument();
    expect(screen.queryByRole("article", { name: /受付 1001/ })).not.toBeInTheDocument();
  });
});
