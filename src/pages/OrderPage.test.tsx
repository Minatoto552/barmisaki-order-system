import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CartProvider } from "../lib/cart-context";
import { serviceDate } from "../lib/limited";
import { OrderPage } from "./OrderPage";

const state = vi.hoisted(() => ({
  placeCart: vi.fn(),
  profile: { id: "u", displayName: "テスト" } as { id: string; displayName: string } | null,
  orders: [] as Array<{ productId: string; createdAt: string }>,
  extraProducts: [] as Array<Record<string, unknown>>,
}));

vi.mock("../lib/data", () => ({
  useData: () => ({
    ...state,
    ready: true,
    serviceDayStart: 0,
    products: [
      { id: "soda", name: "ソーダ", category: "juice", imageUrl: "", isAvailable: true },
      { id: "matcha", name: "抹茶ラテ", category: "juice", imageUrl: "", isAvailable: true },
      { id: "sand", name: "サンド", category: "food", imageUrl: "", isAvailable: false },
      ...state.extraProducts,
    ],
  }),
}));

const open = () =>
  render(
    <MemoryRouter initialEntries={["/order"]}>
      <CartProvider>
        <Routes>
          <Route path="/order" element={<OrderPage />} />
          <Route path="/account" element={<p>アカウント画面</p>} />
        </Routes>
      </CartProvider>
    </MemoryRouter>,
  );

const ticket = () => screen.getByRole("region", { name: "伝票" });

beforeEach(() => {
  localStorage.clear();
  state.placeCart.mockReset();
  state.profile = { id: "u", displayName: "テスト" };
  state.orders = [];
  state.extraProducts = [];
});
afterEach(cleanup);

describe("注文画面", () => {
  it("提供停止中の商品は SOLD OUT として表示し、選べない", () => {
    open();
    expect(screen.getByRole("button", { name: "ソーダを追加" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "サンド（提供停止中）" })).toBeDisabled();
  });

  it("掲載期間中の期間限定メニューだけを最初のスライドに載せる", () => {
    const today = serviceDate();
    state.extraProducts = [
      { id: "winter", name: "冬の限定カクテル", category: "original_cocktail", recipe: "r", imageUrl: "", isAvailable: true, limitedFrom: today, limitedUntil: today },
      { id: "summer", name: "夏の限定ソーダ", category: "juice", imageUrl: "", isAvailable: true, limitedFrom: "2000-07-01", limitedUntil: "2000-08-31" },
    ];
    open();
    const hero = screen.getByRole("region", { name: "期間限定メニュー" });
    expect(within(hero).getByRole("heading", { name: "冬の限定カクテル" })).toBeInTheDocument();
    expect(within(hero).queryByText("夏の限定ソーダ")).not.toBeInTheDocument();
    fireEvent.click(within(hero).getByRole("button", { name: "ご注文はこちら" }));
    expect(within(ticket()).getByText("冬の限定カクテル")).toBeInTheDocument();
  });

  it("掲載中の期間限定メニューがなければスライドを出さない", () => {
    open();
    expect(screen.queryByRole("region", { name: "期間限定メニュー" })).not.toBeInTheDocument();
  });

  it("これまでの注文数が多い順に、順位付きで表示する", () => {
    const now = new Date().toISOString();
    state.orders = [
      { productId: "matcha", createdAt: "2026-01-10T12:00:00Z" },
      { productId: "matcha", createdAt: "2026-02-14T12:00:00Z" },
      { productId: "soda", createdAt: now },
    ];
    open();
    const ranking = screen.getByRole("region", { name: /RANKING/ });
    const names = within(ranking)
      .getAllByRole("button")
      .map((button) => button.getAttribute("aria-label") ?? "")
      .filter((name) => !name.includes("順位へ"));
    expect(names[0]).toMatch(/^抹茶ラテ/);
    expect(names[1]).toMatch(/^ソーダ/);
  });

  it("商品を伝票に入れ、インスタンスとテーブルを選んで注文できる", async () => {
    state.placeCart.mockResolvedValue("1234");
    open();
    fireEvent.click(screen.getByRole("button", { name: "ソーダを追加" }));
    fireEvent.click(screen.getByRole("button", { name: /ソーダを追加/ }));
    expect(within(ticket()).getByText("ソーダ")).toBeInTheDocument();
    expect(within(ticket()).getByLabelText("合計 2点")).toBeInTheDocument();

    fireEvent.click(within(ticket()).getByRole("button", { name: "第一インスタンス" }));
    fireEvent.click(within(ticket()).getByRole("button", { name: "テーブル 3" }));
    fireEvent.click(within(ticket()).getByRole("button", { name: "注文内容を確認" }));
    fireEvent.click(screen.getByRole("button", { name: "この内容で注文する" }));

    expect(await screen.findByText("#1234")).toBeInTheDocument();
    expect(state.placeCart).toHaveBeenCalledWith(
      [expect.objectContaining({ quantity: 2, product: expect.objectContaining({ id: "soda" }) })],
      "first",
      "3",
    );
  });

  it("テーブル未選択では送信せず、理由を表示する", () => {
    open();
    fireEvent.click(screen.getByRole("button", { name: "ソーダを追加" }));
    fireEvent.click(within(ticket()).getByRole("button", { name: "第一インスタンス" }));
    fireEvent.click(within(ticket()).getByRole("button", { name: "注文内容を確認" }));
    fireEvent.click(screen.getByRole("button", { name: "この内容で注文する" }));
    expect(screen.getByRole("alert")).toHaveTextContent("テーブル番号を選択してください。");
    expect(state.placeCart).not.toHaveBeenCalled();
  });

  it("温度が必要な商品は、ホットかアイスを選ぶまで追加しない", () => {
    open();
    fireEvent.click(screen.getByRole("button", { name: "抹茶ラテ（選択して追加）" }));
    const dialog = screen.getByRole("dialog", { name: "抹茶ラテ" });
    fireEvent.click(within(dialog).getByRole("button", { name: "伝票に追加" }));
    expect(within(dialog).getByRole("alert")).toHaveTextContent("ホットかアイスを選んでください。");
    fireEvent.click(within(dialog).getByRole("button", { name: "ホット" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "伝票に追加" }));
    expect(within(ticket()).getByText("抹茶ラテ（ホット）")).toBeInTheDocument();
  });

  it("ノーマルカクテルは色・炭酸・媚薬を選んで追加する", () => {
    open();
    fireEvent.click(screen.getByRole("button", { name: "カラーツイン（選択して追加）" }));
    const dialog = screen.getByRole("dialog", { name: "カラーツイン" });
    fireEvent.click(within(dialog).getByRole("button", { name: "伝票に追加" }));
    expect(within(dialog).getByRole("alert")).toHaveTextContent("1色目を選択してください。");
    fireEvent.click(within(dialog).getByRole("button", { name: "1色目 赤" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "2色目 赤" }));
    // Two yes/no rows in order: soda, then aphrodisiac.
    fireEvent.click(within(dialog).getAllByRole("button", { name: "あり" })[0]);
    fireEvent.click(within(dialog).getAllByRole("button", { name: "なし" })[1]);
    fireEvent.click(within(dialog).getByRole("button", { name: "伝票に追加" }));
    expect(within(ticket()).getByText("カラーツイン")).toBeInTheDocument();
    expect(within(ticket()).getByText("炭酸あり")).toBeInTheDocument();
  });

  it("名前が未登録なら、アカウント画面へ案内する", () => {
    state.profile = null;
    open();
    fireEvent.click(screen.getByRole("button", { name: "ソーダを追加" }));
    expect(screen.getByText("アカウント画面")).toBeInTheDocument();
  });

  it("Ctrl+K で検索欄に移動する", () => {
    open();
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    expect(screen.getByRole("searchbox", { name: "商品を検索" })).toHaveFocus();
  });
});
