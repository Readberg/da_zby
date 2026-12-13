import Link from "next/link";
import { LanguageSwitcher } from "./language-switcher";
import { UserMenuDropdown } from "./user-menu-dropdown";
import { avatarUrl } from "@/lib/avatar";
import { getCurrentUser } from "@/server/services/current-user";
import { getMessages } from "@/i18n/server";

/** Header account slot: compact language + login for guests; unified user dropdown for members. */
export async function UserMenu() {
  const t = getMessages();
  const user = await getCurrentUser();

  if (!user) {
    return (
      <div className="flex items-center gap-2">
        <LanguageSwitcher variant="header" />
        <Link
          href="/login"
          data-umami-event="cta-click"
          data-umami-event-where="header"
          className="inline-flex h-9 items-center rounded-sm bg-accent px-3.5 text-sm font-semibold text-black transition-colors hover:bg-accent-hover"
        >
          {t.auth.login}
        </Link>
      </div>
    );
  }

  return (
    <UserMenuDropdown
      nickname={user.nickname}
      avatarSrc={avatarUrl(user.avatarPath)}
      isStaff={user.role === "admin" || user.role === "moderator"}
    />
  );
}
