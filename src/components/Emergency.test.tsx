import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { EmergencyBanner, EmergencyButton } from "./Emergency";

const state = vi.hoisted(() => ({
  sendEmergency: vi.fn(),
  updateEmergency: vi.fn(),
  emergencies: [] as Array<Record<string, unknown>>,
}));

vi.mock("../lib/data", () => ({
  useData: () => ({ ...state, profile: { displayName: "テスト" }, isStaff: true }),
}));

beforeEach(() => {
  state.sendEmergency.mockReset().mockResolvedValue(undefined);
  state.updateEmergency.mockReset().mockResolvedValue(undefined);
  state.emergencies = [];
});
afterEach(cleanup);

describe("緊急通知", () => {
  it("状況を選んで、確認ボタンを押したときだけ送信する", async () => {
    render(<EmergencyButton />);
    fireEvent.click(screen.getByRole("button", { name: "緊急" }));
    const dialog = screen.getByRole("dialog", { name: "緊急通知" });
    expect(state.sendEmergency).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole("button", { name: "体調不良" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "全員に通知する" }));
    await waitFor(() => expect(state.sendEmergency).toHaveBeenCalledWith("medical", ""));
    expect(await within(dialog).findByText("通知しました")).toBeInTheDocument();
  });

  it("未解決の通知をバナーに出し、スタッフが対応にできる", async () => {
    state.emergencies = [
      { id: "e1", kind: "help", message: "入口", status: "active", creatorName: "ミサキ", createdAt: "2020-01-01T00:00:00Z" },
      { id: "e2", kind: "other", message: "", status: "resolved", creatorName: "A", createdAt: "2020-01-01T00:00:00Z" },
    ];
    render(<EmergencyBanner />);
    expect(screen.getAllByRole("alert")).toHaveLength(1);
    expect(screen.getByText("ミサキ：入口")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "対応する" }));
    await waitFor(() => expect(state.updateEmergency).toHaveBeenCalledWith("e1", "acknowledged"));
  });
});
