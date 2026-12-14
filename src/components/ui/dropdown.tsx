"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { CheckIcon, ChevronDownIcon } from "@/components/ui/icons";
import { Label, Select } from "@/components/ui/field";
import { cx } from "@/lib/cx";

export type DropdownOption = {
  value: string;
  label: string;
};

/**
 * Unified accessible selector: custom dark dropdown with bounded height, internal scrolling,
 * keyboard navigation on desktop (sm+); native <select> on touch/mobile screens for OS ergonomics.
 */
export function DropdownField({
  id,
  label,
  value,
  options,
  disabled = false,
  onChange,
  className,
}: {
  id: string;
  label: string;
  value: string;
  options: DropdownOption[];
  disabled?: boolean;
  onChange: (value: string) => void;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const listId = useId();

  const selectedIndex = options.findIndex((o) => o.value === value);
  const selected = selectedIndex >= 0 ? options[selectedIndex] : options[0];

  useEffect(() => {
    if (!open) return;
    function onPointer(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", onPointer);
    return () => document.removeEventListener("pointerdown", onPointer);
  }, [open]);

  useEffect(() => {
    if (!open || activeIndex < 0) return;
    const item = listRef.current?.children[activeIndex] as HTMLElement | undefined;
    item?.scrollIntoView({ block: "nearest" });
  }, [open, activeIndex]);

  function openMenu() {
    if (disabled || options.length === 0) return;
    setActiveIndex(Math.max(0, selectedIndex));
    setOpen(true);
  }

  function choose(nextValue: string) {
    setOpen(false);
    if (nextValue !== value) onChange(nextValue);
    triggerRef.current?.focus();
  }

  function onTriggerKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (disabled || options.length === 0) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) {
        openMenu();
        return;
      }
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActiveIndex((i) => (i + step + options.length) % options.length);
    } else if (event.key === "Home" && open) {
      event.preventDefault();
      setActiveIndex(0);
    } else if (event.key === "End" && open) {
      event.preventDefault();
      setActiveIndex(options.length - 1);
    } else if (event.key === "Enter" || event.key === " ") {
      if (open && activeIndex >= 0 && options[activeIndex]) {
        event.preventDefault();
        choose(options[activeIndex].value);
      }
    } else if (event.key === "Escape" && open) {
      event.preventDefault();
      setOpen(false);
    } else if (event.key === "Tab" && open) {
      setOpen(false);
    }
  }

  return (
    <div ref={rootRef} className={cx("flex flex-col gap-1", className)}>
      <Label htmlFor={id}>{label}</Label>

      {/* Native select on mobile (< sm) and available for standard label association */}
      <Select
        id={id}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        className="min-h-9 sm:hidden"
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </Select>

      {/* Custom dark dropdown on desktop (sm+) */}
      <div className="relative hidden sm:block">
        <button
          ref={triggerRef}
          type="button"
          disabled={disabled}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={open ? listId : undefined}
          aria-label={`${label}: ${selected?.label ?? ""}`}
          onClick={() => (open ? setOpen(false) : openMenu())}
          onKeyDown={onTriggerKeyDown}
          className={cx(
            "flex h-9 w-full items-center justify-between gap-2 rounded-sm border bg-bg px-3 text-left text-sm text-ink transition-colors",
            open ? "border-accent ring-2 ring-accent/25" : "border-line hover:border-muted/70",
            disabled && "cursor-not-allowed bg-surface text-muted opacity-70",
          )}
        >
          <span className="min-w-0 truncate">{selected?.label ?? "—"}</span>
          <ChevronDownIcon
            className={cx(
              "h-3.5 w-3.5 shrink-0 text-muted transition-transform duration-150",
              open && "rotate-180",
            )}
          />
        </button>

        {open && (
          <ul
            id={listId}
            ref={listRef}
            role="listbox"
            aria-label={label}
            className="absolute left-0 top-full z-30 mt-1 max-h-64 w-full min-w-44 overflow-y-auto rounded-md border border-line bg-surface p-1 shadow-xl"
          >
            {options.map((opt, index) => {
              const isSelected = opt.value === value;
              const isActive = index === activeIndex;
              return (
                <li
                  key={opt.value}
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setActiveIndex(index)}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    choose(opt.value);
                  }}
                  className={cx(
                    "flex min-h-8 cursor-pointer items-center justify-between gap-2 rounded-sm px-2.5 py-1.5 text-sm transition-colors",
                    isActive ? "bg-surface-hover text-ink" : "text-ink",
                    isSelected && "font-semibold text-accent",
                  )}
                >
                  <span className="truncate">{opt.label}</span>
                  {isSelected && <CheckIcon className="h-3.5 w-3.5 shrink-0 text-accent" />}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
