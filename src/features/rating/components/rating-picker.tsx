"use client";

import { useRouter } from "next/navigation";
import { DropdownField } from "@/components/ui/dropdown";
import { ChevronLeftIcon, ChevronRightIcon } from "@/components/ui/icons";
import type { RatingPageData } from "@/server/services/rating";
import { useLocale, useMessages } from "@/i18n/client";

function address(params: { tournament?: string; season?: string; tour?: number }) {
  const query = new URLSearchParams();
  if (params.tournament) query.set("tournament", params.tournament);
  if (params.season) query.set("season", params.season);
  if (params.tour !== undefined) query.set("tour", String(params.tour));
  const text = query.toString();
  return text ? `/rating?${text}` : "/rating";
}

/** Tournament → season → tour (or the whole season); a change opens the page for the new choice. */
/** Only what the selectors need: the rows of the table must not travel to the browser a second time. */
export type RatingPickerData = Pick<
  RatingPageData,
  "tournaments" | "tournament" | "seasons" | "season" | "tours" | "tour"
>;

export function RatingPicker({ data }: { data: RatingPickerData }) {
  const m = useMessages();
  const locale = useLocale();
  const router = useRouter();
  const { tournament, season, tour } = data;
  if (!tournament) return null;

  const tourOptions = [
    { value: "", label: m.rating.wholeSeason },
    ...data.tours.map((t) => ({
      value: String(t.number),
      label: `${m.predictions.tourN.replace("{n}", String(t.number))}${t.title ? ` · ${t.title}` : ""}`,
    })),
  ];

  const currentTourValue = tour ? String(tour.number) : "";
  const currentIdx = tourOptions.findIndex((o) => o.value === currentTourValue);
  const prevOpt = currentIdx > 0 ? tourOptions[currentIdx - 1] : null;
  const nextOpt =
    currentIdx >= 0 && currentIdx < tourOptions.length - 1 ? tourOptions[currentIdx + 1] : null;

  const seasonOptions =
    data.seasons.length === 0
      ? [{ value: "", label: m.rating.noSeasons }]
      : data.seasons.map((s) => ({
          value: s.id,
          label: `${s.name}${s.status === "closed" ? ` (${m.rating.seasonClosedOption})` : ""}`,
        }));

  function goTour(value: string) {
    router.push(
      address({
        tournament: tournament!.slug,
        season: season?.id,
        tour: value === "" ? undefined : Number(value),
      }),
    );
  }

  return (
    <div className="grid gap-2.5 sm:grid-cols-[1fr_1fr_minmax(0,1.25fr)]">
      <DropdownField
        id="rating-tournament"
        label={m.rating.tournament}
        value={tournament.slug}
        options={data.tournaments.map((t) => ({ value: t.slug, label: t.name }))}
        onChange={(value) => router.push(address({ tournament: value }))}
      />
      <DropdownField
        id="rating-season"
        label={m.rating.season}
        value={season?.id ?? ""}
        disabled={data.seasons.length === 0}
        options={seasonOptions}
        onChange={(value) => router.push(address({ tournament: tournament.slug, season: value }))}
      />
      <div className="flex items-end gap-1.5">
        <DropdownField
          id="rating-tour"
          label={m.rating.tour}
          value={currentTourValue}
          disabled={!season}
          options={tourOptions}
          onChange={goTour}
          className="min-w-0 flex-1"
        />
        {season && data.tours.length > 0 && (
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              disabled={!prevOpt}
              aria-label={locale === "en" ? "Previous round" : "Предыдущий тур"}
              onClick={() => prevOpt && goTour(prevOpt.value)}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-sm border border-line bg-bg text-ink transition-colors hover:bg-surface-hover disabled:cursor-not-allowed disabled:opacity-35"
            >
              <ChevronLeftIcon className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={!nextOpt}
              aria-label={locale === "en" ? "Next round" : "Следующий тур"}
              onClick={() => nextOpt && goTour(nextOpt.value)}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-sm border border-line bg-bg text-ink transition-colors hover:bg-surface-hover disabled:cursor-not-allowed disabled:opacity-35"
            >
              <ChevronRightIcon className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
