import type { Metadata } from "next";
import { Suspense } from "react";
import { Container } from "@/components/ui/container";
import { Skeleton } from "@/components/ui/skeleton";
import { StandingsPicker } from "@/features/standings/components/standings-picker";
import { StandingsTable } from "@/features/standings/components/standings-table";
import { formatDateTime } from "@/lib/local-time";
import { firstParam } from "@/lib/search-params";
import { getStandingsPageCached } from "@/server/services/standings.cached";
import { getLocale, getMessages, initLocale, messagesFor } from "@/i18n/server";
import { PredictionsTabs } from "@/features/predictions/components/predictions-tabs";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/standings">): Promise<Metadata> {
  const t = await messagesFor(params);
  return { title: t.standings.title };
}

async function StandingsContent({
  searchParams,
}: {
  searchParams: PageProps<"/[locale]/standings">["searchParams"];
}) {
  const t = getMessages();
  const params = await searchParams;
  const data = await getStandingsPageCached(
    firstParam(params.tournament),
    firstParam(params.season),
  );
  if (!data.tournament) return <p className="text-muted">{t.standings.noTournaments}</p>;

  return (
    <>
      <StandingsPicker
        data={{
          tournaments: data.tournaments,
          tournament: data.tournament,
          seasons: data.seasons,
          season: data.season,
        }}
      />
      {!data.season ? (
        <p className="text-muted">{t.rating.noSeasons}</p>
      ) : data.rows.length === 0 ? (
        <p className="text-muted">{t.standings.empty}</p>
      ) : (
        <section className="flex flex-col gap-4">
          <p className="text-sm text-muted">
            {data.updatedAt
              ? t.standings.updated.replace(
                  "{date}",
                  formatDateTime(data.updatedAt, undefined, getLocale()),
                )
              : t.standings.noResults}{" "}
            {t.standings.refresh}
          </p>
          <StandingsTable rows={data.rows} />
          <p className="text-sm text-muted">
            {t.standings.counted
              .replace("{counted}", String(data.counted))
              .replace("{total}", String(data.total))}
          </p>
          <p className="text-sm text-muted">{t.standings.rules}</p>
        </section>
      )}
    </>
  );
}

export default async function StandingsPage(props: PageProps<"/[locale]/standings">) {
  await initLocale(props.params);
  const t = getMessages();
  return (
    <Container size="predictions" className="flex flex-col gap-4 py-5 sm:py-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-h1 font-bold text-ink">{t.standings.heading}</h1>
        <PredictionsTabs />
      </div>
      <p className="max-w-2xl text-sm text-muted">{t.standings.lead}</p>
      <Suspense fallback={<Skeleton className="h-96" />}>
        <StandingsContent searchParams={props.searchParams} />
      </Suspense>
    </Container>
  );
}
