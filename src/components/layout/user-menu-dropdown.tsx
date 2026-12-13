"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { CheckIcon, ChevronDownIcon } from "@/components/ui/icons";
import { EVENTS, track } from "@/lib/analytics";
import { cx } from "@/lib/cx";
import { LOCALES, LOCALE_NAMES, isLocale } from "@/i18n/config";
import { saveLocale } from "@/i18n/cookie";
import { useLocale, useMessages } from "@/i18n/client";
import { useAppPathname } from "@/i18n/use-app-pathname";

type Props = {
  nickname: string | null;
  avatarSrc: string | null;
  isStaff: boolean;
};

const menuItemClass =
  "flex min-h-9 w-full items-center justify-between gap-2 rounded-sm px-2.5 text-left text-sm text-ink transition-colors hover:bg-surface-hover";

/**
 * Unified user menu: profile, edit settings, staff admin link (when permitted), language switcher,
 * and POST sign-out in one compact dropdown.
 */
export function UserMenuDropdown({ nickname, avatarSrc, isStaff }: Props) {
  const t = useMessages();
  const locale = useLocale();
  const pathname = useAppPathname();
  const [open, setOpen] = useState(false);
  const [seenPath, setSeenPath] = useState(pathname);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  if (seenPath !== pathname) {
    setSeenPath(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    function onPointer(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  function chooseLocale(code: string) {
    setOpen(false);
    if (!isLocale(code) || code === locale) return;
    saveLocale(code);
    track(EVENTS.languageChange, { language: code });
    window.location.reload();
  }

  const displayName = nickname ?? t.auth.profile;

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={t.auth.userMenu}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex h-9 items-center gap-2 rounded-sm border border-line bg-surface px-2 text-sm font-medium text-ink transition-colors hover:border-muted/60 hover:bg-surface-hover"
      >
        <Avatar src={avatarSrc} name={displayName} size="xs" />
        <span className="hidden max-w-28 truncate sm:inline">{displayName}</span>
        <ChevronDownIcon
          className={cx(
            "h-3.5 w-3.5 text-muted transition-transform duration-150",
            open && "rotate-180",
          )}
        />
      </button>

      {open && (
        <div
          id={menuId}
          role="menu"
          aria-label={t.auth.userMenu}
          className="absolute right-0 top-full z-50 mt-1.5 w-56 animate-page-in rounded-md border border-line bg-surface p-1.5 shadow-lg"
        >
          {nickname && (
            <div className="border-b border-line px-2.5 py-2">
              <p className="truncate text-sm font-semibold text-ink">{nickname}</p>
            </div>
          )}

          <div className="flex flex-col py-1">
            <Link href="/profile" role="menuitem" className={menuItemClass}>
              {t.auth.profile}
            </Link>
            <Link href="/profile/edit" role="menuitem" className={menuItemClass}>
              {t.profile.edit}
            </Link>
            {isStaff && (
              <Link href="/admin" role="menuitem" className={cx(menuItemClass, "text-accent")}>
                {t.auth.adminPanel}
              </Link>
            )}
          </div>

          <div className="border-t border-line py-1">
            <p className="px-2.5 py-1 text-xs font-medium text-muted">{t.footer.languageLabel}</p>
            <div className="flex flex-col">
              {LOCALES.map((code) => (
                <button
                  key={code}
                  type="button"
                  role="menuitemradio"
                  aria-checked={code === locale}
                  lang={code}
                  onClick={() => chooseLocale(code)}
                  className={cx(menuItemClass, code === locale && "font-semibold")}
                >
                  <span>{LOCALE_NAMES[code]}</span>
                  {code === locale && <CheckIcon className="h-3.5 w-3.5 text-accent" />}
                </button>
              ))}
            </div>
          </div>

          <div className="border-t border-line pt-1">
            <form action="/auth/signout" method="post">
              <button
                type="submit"
                role="menuitem"
                className={cx(menuItemClass, "text-muted hover:text-danger")}
              >
                {t.auth.logout}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
