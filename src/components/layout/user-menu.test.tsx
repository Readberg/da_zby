import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

const getCurrentUser = vi.fn();
vi.mock("@/server/services/current-user", () => ({ getCurrentUser }));
vi.mock("@/lib/avatar", () => ({ avatarUrl: () => null }));
vi.mock("@/i18n/use-app-pathname", () => ({ useAppPathname: () => "/" }));

const { UserMenu } = await import("./user-menu");

describe("UserMenu", () => {
  it("offers sign-in to guests", async () => {
    getCurrentUser.mockResolvedValue(null);
    render(await UserMenu());
    expect(screen.getByRole("link", { name: "Войти" })).toHaveAttribute("href", "/login");
    expect(screen.queryByRole("button", { name: "Меню пользователя" })).not.toBeInTheDocument();
  });

  it("offers a Profile link and a POST sign-out for users in the dropdown", async () => {
    getCurrentUser.mockResolvedValue({
      id: "u1",
      nickname: "Readberg",
      avatarPath: null,
      role: "admin",
    });
    render(await UserMenu());
    await userEvent.click(screen.getByRole("button", { name: "Меню пользователя" }));
    expect(screen.getByRole("menuitem", { name: "Профиль" })).toHaveAttribute("href", "/profile");
    const form = screen.getByRole("menuitem", { name: "Выйти" }).closest("form");
    expect(form).toHaveAttribute("method", "post");
    expect(form).toHaveAttribute("action", "/auth/signout");
  });

  it("shows the same Profile link before a nickname is chosen", async () => {
    getCurrentUser.mockResolvedValue({
      id: "u1",
      nickname: null,
      avatarPath: null,
      role: "user",
    });
    render(await UserMenu());
    await userEvent.click(screen.getByRole("button", { name: "Меню пользователя" }));
    expect(screen.getByRole("menuitem", { name: "Профиль" })).toHaveAttribute("href", "/profile");
    expect(screen.queryByText("Выбрать ник")).not.toBeInTheDocument();
  });

  it("shows the Admin link to staff only", async () => {
    getCurrentUser.mockResolvedValue({
      id: "u1",
      nickname: "Readberg",
      avatarPath: null,
      role: "admin",
    });
    const admin = render(await UserMenu());
    await userEvent.click(screen.getByRole("button", { name: "Меню пользователя" }));
    expect(screen.getByRole("menuitem", { name: "Админка" })).toHaveAttribute("href", "/admin");
    admin.unmount();

    getCurrentUser.mockResolvedValue({
      id: "u2",
      nickname: "Petya",
      avatarPath: null,
      role: "user",
    });
    render(await UserMenu());
    await userEvent.click(screen.getByRole("button", { name: "Меню пользователя" }));
    expect(screen.queryByRole("menuitem", { name: "Админка" })).not.toBeInTheDocument();
  });
});
