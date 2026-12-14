import Link from "next/link";
import { connection } from "next/server";
import { buttonClasses } from "@/components/ui/button";
import { ClubLogo } from "@/components/ui/club-logo";
import { formatDateTime, formatDayMonth, formatTimeOfDay } from "@/lib/local-time";
import { getHomeCached } from "@/server/services/home.cached";
import { composePredictionsPage } from "@/server/services/predictions";
import { getMessages, getLocale } from "@/i18n/server";

/** Next tour: compact fixture list with deadline and season/tour-aware action. */
export async function NextTour({
  showAction = false,
  showSectionHeading = false,
}: {
  showAction?: boolean;
  showSectionHeading?: boolean;
} = {}) {
  const locale = getLocale();
  const t = getMessages();
  await connection();
  const { pub } = await getHomeCached();
  const page = composePredictionsPage(pub, {}, undefined, new Date());
  const { tour, season, matches, tournament } = page;

  if (!tournament || !tour) {
    return (
      <div className="rounded-md border border-line bg-surface p-5">
        <p className="text-sm font-semibold text-ink">{t.home.soonTitle}</p>
        <p className="mt-1 text-sm text-muted">{t.home.soonText}</p>
      </div>
    );
  }

  const seasonClosed = season?.status === "closed";
  const allFinished = matches.length > 0 && matches.every((m) => m.status === "finished");
  const sectionTitle = seasonClosed
    ? t.home.seasonSummaryTitle
    : !tour.open || allFinished
      ? t.home.lastTourTitle
      : t.home.memberTitle;
  const query = new URLSearchParams({ tournament: tournament.slug });
  if (season) query.set("season", season.id);
  if (!seasonClosed) query.set("tour", String(tour.number));

  const ctaHref = seasonClosed
    ? `/rating?${query}`
    : tour.open
      ? `/predictions?${query}`
      : `/rating?${query}`;
  const ctaLabel = seasonClosed
    ? t.home.ctaSeasonResults
    : tour.open
      ? t.home.ctaUser
      : t.home.ctaTourResults;

  const TourHeading = showSectionHeading ? "h3" : "h2";

  return (
    <div className="flex flex-col gap-3">
      {showSectionHeading && (
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-h3 font-semibold text-ink">{sectionTitle}</h2>
          <Link
            href={ctaHref}
            className="text-xs font-medium text-muted underline-offset-4 hover:text-ink hover:underline"
          >
            {ctaLabel}
          </Link>
        </div>
      )}
      <div className="flex flex-col rounded-md border border-line bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted">
              <span>{tournament.name}</span>
              {season ? <span> · {season.name}</span> : null}
            </p>
            <TourHeading className="text-h3 font-semibold text-ink">
              {t.predictions.tourN.replace("{n}", String(tour.number))}
              {tour.title ? ` · ${tour.title}` : ""}
            </TourHeading>
          </div>
          <span
            className={`inline-flex items-center rounded-sm border px-2 py-0.5 text-xs font-medium ${
              tour.open && !seasonClosed
                ? "border-accent/40 bg-accent/10 text-accent"
                : "border-line bg-surface-alt text-muted"
            }`}
          >
            {seasonClosed
              ? t.predictions.seasonIsClosed
              : tour.deadlineAt
                ? `${tour.open ? t.predictions.openUntil : t.predictions.closedSince} ${formatDateTime(tour.deadlineAt, undefined, locale)}`
                : t.predictions.noDeadline}
          </span>
        </div>

        <ul className="divide-y divide-line/70">
          {matches.slice(0, 3).map((match) => (
            <li
              key={match.id}
              className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 px-4 py-2.5 transition-colors hover:bg-surface-hover/50"
            >
              <span className="flex min-w-0 items-center justify-end gap-2 text-right">
                <span className="min-w-0 truncate text-sm font-medium text-ink">
                  {match.home.name}
                </span>
                <ClubLogo src={match.home.logoUrl} name={match.home.name} size={24} />
              </span>
              <span className="flex min-w-16 flex-col items-center text-center tabular-nums">
                <span className="text-sm font-semibold text-ink">
                  {match.status === "finished"
                    ? `${match.homeScore} : ${match.awayScore}`
                    : formatTimeOfDay(match.kickoffAt, undefined, locale)}
                </span>
                <span className="text-[11px] text-muted">
                  {formatDayMonth(match.kickoffAt, undefined, locale)}
                </span>
              </span>
              <span className="flex min-w-0 items-center gap-2 text-left">
                <ClubLogo src={match.away.logoUrl} name={match.away.name} size={24} />
                <span className="min-w-0 truncate text-sm font-medium text-ink">
                  {match.away.name}
                </span>
              </span>
            </li>
          ))}
        </ul>

        {(matches.length > 3 || showAction) && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3">
            {matches.length > 3 ? (
              <p className="text-xs text-muted">
                {t.home.moreMatches.replace("{n}", String(matches.length - 3))}
              </p>
            ) : (
              <span />
            )}
            {showAction && (
              <Link
                href={ctaHref}
                data-umami-event="cta-click"
                data-umami-event-where="member"
                className={buttonClasses(
                  tour.open && !seasonClosed ? "primary" : "secondary",
                  "",
                  "sm",
                )}
              >
                {ctaLabel}
              </Link>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/** The main action of a signed-in visitor on the home page. */
export function MemberAction() {
  const t = getMessages();
  return (
    <Link
      href="/predictions"
      data-umami-event="cta-click"
      data-umami-event-where="member"
      className={buttonClasses("primary")}
    >
      {t.home.ctaUser}
    </Link>
  );
}
