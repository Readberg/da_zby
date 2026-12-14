"use client";

import { useRouter } from "next/navigation";
import { DropdownField } from "@/components/ui/dropdown";
import type { StandingsPageData } from "@/server/services/standings";
import { useMessages } from "@/i18n/client";

function address(params: { tournament?: string; season?: string }) {
  const query = new URLSearchParams();
  if (params.tournament) query.set("tournament", params.tournament);
  if (params.season) query.set("season", params.season);
  const text = query.toString();
  return text ? `/standings?${text}` : "/standings";
}

/** Tournament → season; a change opens the page for the new choice. */
export function StandingsPicker({
  data,
}: {
  data: Pick<StandingsPageData, "tournaments" | "tournament" | "seasons" | "season">;
}) {
  const m = useMessages();
  const router = useRouter();
  const { tournament, season } = data;
  if (!tournament) return null;

  const seasonOptions =
    data.seasons.length === 0
      ? [{ value: "", label: m.rating.noSeasons }]
      : data.seasons.map((s) => ({
          value: s.id,
          label: `${s.name}${s.status === "closed" ? ` (${m.rating.seasonClosedOption})` : ""}`,
        }));

  return (
    <div className="grid gap-2.5 sm:max-w-xl sm:grid-cols-2">
      <DropdownField
        id="standings-tournament"
        label={m.rating.tournament}
        value={tournament.slug}
        options={data.tournaments.map((t) => ({ value: t.slug, label: t.name }))}
        onChange={(value) => router.push(address({ tournament: value }))}
      />
      <DropdownField
        id="standings-season"
        label={m.rating.season}
        value={season?.id ?? ""}
        disabled={data.seasons.length === 0}
        options={seasonOptions}
        onChange={(value) => router.push(address({ tournament: tournament.slug, season: value }))}
      />
    </div>
  );
}
