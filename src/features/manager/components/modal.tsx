"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * A modal window: Escape or a click outside closes it, focus stays inside while it is open and
 * goes back to where it was, and the page behind does not scroll. Works on a phone: full width.
 */
export function Modal({
  label,
  closeLabel,
  onClose,
  variant = "dialog",
  children,
}: {
  label: string;
  closeLabel: string;
  onClose: () => void;
  variant?: "dialog" | "drawer";
  children: ReactNode;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panel.current?.focus({ preventScroll: true });

    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.stopPropagation();
        close.current();
        return;
      }
      if (event.key !== "Tab" || !panel.current) return;
      const items = [...panel.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
      if (items.length === 0) {
        event.preventDefault();
        return;
      }
      const first = items[0]!;
      const last = items[items.length - 1]!;
      const active = document.activeElement;
      if (event.shiftKey && (active === first || active === panel.current)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      document.body.style.overflow = overflow;
      before?.focus?.({ preventScroll: true });
    };
  }, []);

  const isDrawer = variant === "drawer";

  return createPortal(
    <div
      className={
        isDrawer
          ? "fixed inset-0 z-50 flex justify-end bg-black/70"
          : "fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 sm:items-center sm:p-6"
      }
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        className={
          isDrawer
            ? "relative h-full w-full overflow-y-auto border-l border-line bg-bg p-5 shadow-2xl outline-none sm:max-w-lg sm:p-6"
            : "relative max-h-[92vh] w-full overflow-y-auto rounded-t-md border border-line bg-bg p-5 shadow-2xl outline-none sm:max-w-xl sm:rounded-md sm:p-6"
        }
      >
        <button
          type="button"
          onClick={onClose}
          aria-label={closeLabel}
          className="absolute right-3 top-3 inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-sm text-xl leading-none text-muted transition-colors hover:bg-surface-hover hover:text-ink"
        >
          <span aria-hidden="true">×</span>
        </button>
        {children}
      </div>
    </div>,
    document.body,
  );
}
