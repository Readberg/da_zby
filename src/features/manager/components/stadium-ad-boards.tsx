"use client";

import { memo, useEffect, useRef } from "react";
import type { ResolvedAdBoard } from "@/lib/manager/ad-boards";

/**
 * Renders 3 independent perimeter ad boards (top or bottom touchline) outside the 60fps Canvas loop.
 * - Images load independently with browser caching (`decoding="async"`, `loading="lazy"`).
 * - Viewable impressions are tracked via IntersectionObserver (>=50% visible for >=1000ms,
 *   once per campaign per session) — never on animation frames.
 */
export const StadiumAdRow = memo(function StadiumAdRow({
  boards,
  position,
  onImpression,
  onClick,
}: {
  boards: readonly ResolvedAdBoard[];
  position: "top" | "bottom";
  onImpression?: (campaignId: string, slotId: string) => void;
  onClick?: (campaignId: string, slotId: string) => void;
}) {
  const rowRef = useRef<HTMLDivElement>(null);
  const seenRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!onImpression) return;
    const node = rowRef.current;
    if (!node || typeof IntersectionObserver === "undefined") return;

    let timer: ReturnType<typeof setTimeout> | null = null;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        if (entry.isIntersecting && entry.intersectionRatio >= 0.5) {
          if (!timer) {
            timer = setTimeout(() => {
              for (const b of boards) {
                if (b.creative.kind !== "advertiser") continue;
                const key = `${b.creative.campaignId}:${b.slotId}`;
                if (!seenRef.current.has(key)) {
                  seenRef.current.add(key);
                  onImpression(b.creative.campaignId, b.slotId);
                }
              }
              timer = null;
            }, 1000);
          }
        } else if (timer) {
          clearTimeout(timer);
          timer = null;
        }
      },
      { threshold: 0.5 },
    );

    observer.observe(node);
    return () => {
      if (timer) clearTimeout(timer);
      observer.disconnect();
    };
  }, [boards, onImpression]);

  return (
    <div
      ref={rowRef}
      data-ad-row={position}
      className="grid grid-cols-3 gap-1.5 bg-stadium-border px-2 py-1"
    >
      {boards.map((board) => {
        const { slotId, creative } = board;
        if (creative.kind === "brand") {
          return (
            <div
              key={slotId}
              data-ad-slot={slotId}
              className="flex h-5 items-center justify-center overflow-hidden rounded-[2px] bg-accent px-1.5 select-none sm:h-6"
            >
              <span className="truncate text-[9px] font-extrabold tracking-[0.14em] text-black sm:text-[10px]">
                {creative.label}
              </span>
            </div>
          );
        }

        const inner = (
          <div className="flex h-5 w-full items-center justify-center gap-1.5 overflow-hidden rounded-[2px] bg-bg/95 px-1.5 ring-1 ring-inset ring-line sm:h-6">
            {creative.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={creative.imageUrl}
                alt={creative.advertiser}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-contain"
              />
            ) : (
              <>
                {creative.logoUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={creative.logoUrl}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="h-3.5 w-3.5 shrink-0 object-contain sm:h-4 sm:w-4"
                  />
                )}
                <span className="truncate text-[9px] font-bold tracking-wide text-ink sm:text-[10px]">
                  {creative.tagline || creative.advertiser}
                </span>
              </>
            )}
          </div>
        );

        if (creative.targetUrl) {
          return (
            <a
              key={slotId}
              data-ad-slot={slotId}
              href={creative.targetUrl}
              target="_blank"
              rel="noopener noreferrer sponsored"
              aria-label={creative.advertiser}
              onClick={() => onClick?.(creative.campaignId, slotId)}
              className="block focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
            >
              {inner}
            </a>
          );
        }

        return (
          <div key={slotId} data-ad-slot={slotId}>
            {inner}
          </div>
        );
      })}
    </div>
  );
});
