"use client";

import { useRouter } from "next/navigation";
import { DropdownField } from "@/components/ui/dropdown";
import { ChevronLeftIcon, ChevronRightIcon } from "@/components/ui/icons";
import type { PredictionsPageData } from "@/server/services/predictions";
import { useLocale, useMessages } from "@/i18n/client";

function address(params: { tournament?: string; season?: string; tour?: number }) {
  const query = new URLSearchParams();
  if (params.tournament) query.set("tournament", params.tournament);
  if (params.season) query.set("season", params.season);
  if (params.tour !== undefined) query.set("tour", String(params.tour));
  const text = query.toString();
  return text ? `/predictions?${text}` : "/predictions";
}

/** Tournament → season → tour selectors; every change opens the page for the new choice. */
/** Only what the selectors need: the matches must not travel to the browser a second time. */
export type PredictionPickerData = Pick<
  PredictionsPageData,
  "tournaments" | "tournament" | "seasons" | "season" | "tours" | "tour"
>;

export function PredictionPicker({ data }: { data: PredictionPickerData }) {
  const m = useMessages();
  const locale = useLocale();
  const router = useRouter();
  const { tournament, season, tour } = data;
  if (!tournament) return null;

  const tourIndex = tour ? data.tours.findIndex((t) => t.number === tour.number) : -1;
  const prevTour = tourIndex > 0 ? data.tours[tourIndex - 1] : null;
  const nextTour =
    tourIndex >= 0 && tourIndex < data.tours.length - 1 ? data.tours[tourIndex + 1] : null;

  const seasonOptions =
    data.seasons.length === 0
      ? [{ value: "", label: m.predictions.noSeasons }]
      : data.seasons.map((s) => ({
          value: s.id,
          label: `${s.name}${s.status === "closed" ? ` (${m.predictions.seasonClosed})` : ""}`,
        }));

  const tourOptions =
    data.tours.length === 0
      ? [{ value: "", label: m.predictions.noTours }]
      : data.tours.map((t) => ({
          value: String(t.number),
          label: `${m.predictions.tourN.replace("{n}", String(t.number))}${t.title ? ` · ${t.title}` : ""}`,
        }));

  return (
    <div className="grid gap-2.5 sm:grid-cols-[1fr_1fr_minmax(0,1.25fr)]">
      <DropdownField
        id="pick-tournament"
        label={m.predictions.tournament}
        value={tournament.slug}
        options={data.tournaments.map((t) => ({ value: t.slug, label: t.name }))}
        onChange={(value) => router.push(address({ tournament: value }))}
      />
      <DropdownField
        id="pick-season"
        label={m.predictions.season}
        value={season?.id ?? ""}
        disabled={data.seasons.length === 0}
        options={seasonOptions}
        onChange={(value) => router.push(address({ tournament: tournament.slug, season: value }))}
      />
      <div className="flex items-end gap-1.5">
        <DropdownField
          id="pick-tour"
          label={m.predictions.tour}
          value={tour ? String(tour.number) : ""}
          disabled={data.tours.length === 0}
          options={tourOptions}
          onChange={(value) =>
            router.push(
              address({
                tournament: tournament.slug,
                season: season?.id,
                tour: Number(value),
              }),
            )
          }
          className="min-w-0 flex-1"
        />
        {data.tours.length > 1 && (
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              disabled={!prevTour}
              aria-label={locale === "en" ? "Previous round" : "Предыдущий тур"}
              onClick={() =>
                prevTour &&
                router.push(
                  address({
                    tournament: tournament.slug,
                    season: season?.id,
                    tour: prevTour.number,
                  }),
                )
              }
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-sm border border-line bg-bg text-ink transition-colors hover:bg-surface-hover disabled:cursor-not-allowed disabled:opacity-35"
            >
              <ChevronLeftIcon className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={!nextTour}
              aria-label={locale === "en" ? "Next round" : "Следующий тур"}
              onClick={() =>
                nextTour &&
                router.push(
                  address({
                    tournament: tournament.slug,
                    season: season?.id,
                    tour: nextTour.number,
                  }),
                )
              }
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
