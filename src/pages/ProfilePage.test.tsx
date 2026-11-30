import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ProfilePage } from "./ProfilePage";

const previous = { id: "old", displayName: "ミサキ", iconUrl: "", createdAt: "", updatedAt: "" };
const state = vi.hoisted(() => ({
  saveProfile: vi.fn(),
  restoreProfile: vi.fn(),
}));

vi.mock("../lib/data", () => ({
  useData: () => ({ ...state, profile: null, recoverableProfiles: [previous] }),
}));

const open = () =>
  render(
    <MemoryRouter>
      <ProfilePage />
    </MemoryRouter>,
  );

beforeEach(() => {
  state.saveProfile.mockReset().mockResolvedValue(undefined);
  state.restoreProfile.mockReset().mockResolvedValue(undefined);
});
afterEach(cleanup);

describe("アカウント", () => {
  it("以前のアカウントを選んで引き継げる", async () => {
    open();
    fireEvent.click(screen.getByRole("button", { name: /ミサキ/ }));
    await waitFor(() => expect(state.restoreProfile).toHaveBeenCalledWith(previous));
  });

  it("名前を登録できる", async () => {
    open();
    fireEvent.change(screen.getByLabelText(/表示名/), { target: { value: "テスト" } });
    fireEvent.click(screen.getByRole("button", { name: "登録する" }));
    await waitFor(() => expect(state.saveProfile).toHaveBeenCalledWith("テスト"));
  });

  it("名前が空なら保存せず理由を表示する", () => {
    open();
    fireEvent.click(screen.getByRole("button", { name: "登録する" }));
    expect(screen.getByRole("alert")).toHaveTextContent("名前を入力してください。");
    expect(state.saveProfile).not.toHaveBeenCalled();
  });
});
