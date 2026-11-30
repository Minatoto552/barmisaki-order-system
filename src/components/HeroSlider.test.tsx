import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { HeroSlider } from "./HeroSlider";
import type { Product } from "../types";

const item = (id: string, name: string) =>
  ({ id, name, category: "juice", imageUrl: "", isAvailable: true, limitedFrom: "2026-11-01", limitedUntil: "2026-11-30" }) as Product;

afterEach(cleanup);

describe("期間限定メニューのスライダー", () => {
  it("次へを押すと順に進み、最後の次は最初に戻る", () => {
    // jsdom has no matchMedia, so the slider takes the reduced-motion path and wraps without animation.
    render(<HeroSlider items={[item("a", "一品目"), item("b", "二品目"), item("c", "三品目")]} onChoose={vi.fn()} />);
    const dots = within(screen.getByRole("group", { name: "スライドを選ぶ" }));
    const currentDot = () => dots.getAllByRole("button").findIndex((dot) => dot.getAttribute("aria-current") === "true");
    expect(currentDot()).toBe(0);
    fireEvent.click(screen.getByRole("button", { name: "次のスライド" }));
    expect(currentDot()).toBe(1);
    fireEvent.click(screen.getByRole("button", { name: "次のスライド" }));
    fireEvent.click(screen.getByRole("button", { name: "次のスライド" }));
    expect(currentDot()).toBe(0);
    fireEvent.click(screen.getByRole("button", { name: "前のスライド" }));
    expect(currentDot()).toBe(2);
  });

  it("表示中のスライドだけが操作でき、端の複製は読み上げない", () => {
    const onChoose = vi.fn();
    render(<HeroSlider items={[item("a", "一品目"), item("b", "二品目")]} onChoose={onChoose} />);
    // Only the current slide is exposed; copies and neighbours are hidden.
    expect(screen.getAllByRole("heading")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "ご注文はこちら" }));
    expect(onChoose).toHaveBeenCalledWith(expect.objectContaining({ id: "a" }));
  });

  it("1品だけならループも矢印も出さない", () => {
    render(<HeroSlider items={[item("a", "一品目")]} onChoose={vi.fn()} />);
    expect(screen.queryByRole("button", { name: "次のスライド" })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "一品目" })).toBeInTheDocument();
  });
});
