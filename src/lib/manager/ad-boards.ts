/**
 * Stadium perimeter ad-board model for the 6 commercial slots around the 2D pitch.
 * Decoupled from the dynamic 60fps Canvas renderer so boards never re-render per frame.
 */

export const AD_BOARD_SLOTS = [
  "top-left",
  "top-center",
  "top-right",
  "bottom-left",
  "bottom-center",
  "bottom-right",
] as const;

export type AdBoardSlotId = (typeof AD_BOARD_SLOTS)[number];

export type AdBoardCreative =
  | { kind: "brand"; label: string }
  | {
      kind: "advertiser";
      campaignId: string;
      advertiser: string;
      imageUrl?: string | null;
      logoUrl?: string | null;
      targetUrl?: string | null;
      /** Optional label shown when only a logo or text sponsor is configured. */
      tagline?: string | null;
    };

export type AdCampaignInput = {
  id: string;
  advertiser: string;
  imageUrl?: string | null;
  logoUrl?: string | null;
  targetUrl?: string | null;
  tagline?: string | null;
  /** Either specific slots, multiple slots, or `"all"` for exclusive stadium branding. */
  slots: readonly AdBoardSlotId[] | "all";
  priority: number;
  active: boolean;
  startsAt?: string | null;
  endsAt?: string | null;
};

export type ResolvedAdBoard = {
  slotId: AdBoardSlotId;
  creative: AdBoardCreative;
};

/**
 * Resolves all 6 independent perimeter board slots for a match view.
 * Falls back cleanly to the branded «Да Забей» banner when no active campaign targets a slot.
 */
export function resolveStadiumBoards(
  brandLabel: string,
  campaigns: readonly AdCampaignInput[] = [],
  nowMs?: number,
): ResolvedAdBoard[] {
  const active = campaigns
    .filter((c) => {
      if (!c.active) return false;
      if (nowMs !== undefined && c.startsAt && Date.parse(c.startsAt) > nowMs) return false;
      if (nowMs !== undefined && c.endsAt && Date.parse(c.endsAt) < nowMs) return false;
      return true;
    })
    .sort((a, b) => b.priority - a.priority);

  return AD_BOARD_SLOTS.map((slotId) => {
    const match = active.find((c) => c.slots === "all" || c.slots.includes(slotId));
    if (!match) {
      return { slotId, creative: { kind: "brand", label: brandLabel } };
    }
    return {
      slotId,
      creative: {
        kind: "advertiser",
        campaignId: match.id,
        advertiser: match.advertiser,
        imageUrl: match.imageUrl ?? null,
        logoUrl: match.logoUrl ?? null,
        targetUrl: match.targetUrl ?? null,
        tagline: match.tagline ?? null,
      },
    };
  });
}
