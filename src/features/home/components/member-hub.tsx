import Link from "next/link";
import { buttonClasses } from "@/components/ui/button";
import { ClubBadge } from "@/features/manager/components/club-badge";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/local-time";
import { formatMoney } from "@/lib/manager/money-format";
import { getHomeCached } from "@/server/services/home.cached";
import { getProfileStatsCached } from "@/server/services/rating.cached";
import { getMyClub } from "@/server/services/manager/club";
import type { CurrentUser } from "@/server/services/current-user";
import { getLocale, getMessages } from "@/i18n/server";

/**
 * Personal football hub strip for signed-in users: rating matched to the current season context
 * and Football Manager club status + next match + lineup status from existing services.
 */
export async function MemberSummary({ user }: { user: CurrentUser }) {
  const t = getMessages();
  const locale = getLocale();
  const offset = user.utcOffsetMinutes ?? 180;

  const supabase = await createClient();
  const [homeData, stats, clubView] = await Promise.all([
    getHomeCached().catch(() => null),
    getProfileStatsCached(user.id).catch(() => []),
    getMyClub(supabase, user.id).catch(() => null),
  ]);

  const activeSeasonId = homeData?.pub.season?.id ?? null;
  const activeTournamentName = homeData?.pub.tournament?.name ?? null;
  const activeSeasonName = homeData?.pub.season?.name ?? null;

  const currentStat = activeSeasonId
    ? (stats.find((s) => s.seasonId === activeSeasonId) ?? null)
    : (stats[0] ?? null);
  const previousStat = !currentStat ? (stats[0] ?? null) : null;

  const club = clubView?.club ?? null;
  const nextMatch = clubView?.nextMatch ?? null;

  const lineupSent = club
    ? await Promise.resolve(
        supabase.from("mgr_lineups").select("updated_at").eq("club_id", club.id).maybeSingle(),
      )
        .then((r) => Boolean(r.data?.updated_at))
        .catch(() => false)
    : false;

  const statToShow = currentStat ?? previousStat;

  return (
    <section aria-label={t.home.hubTitle} className="grid gap-4 md:grid-cols-2">
      {/* Personal rating summary with explicit season context */}
      <div className="flex flex-col justify-between gap-3 rounded-md border border-line bg-surface p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">
              {t.home.myRating}
            </h2>
            {statToShow ? (
              <p className="mt-0.5 truncate text-xs text-muted">
                {statToShow.tournamentName} · {statToShow.seasonName}
                {previousStat && activeSeasonName ? ` · ${t.home.noCurrentSeasonStats}` : ""}
              </p>
            ) : (
              activeTournamentName &&
              activeSeasonName && (
                <p className="mt-0.5 truncate text-xs text-muted">
                  {activeTournamentName} · {activeSeasonName}
                </p>
              )
            )}
          </div>
          <Link
            href="/profile"
            className="shrink-0 text-xs font-medium text-muted underline-offset-4 hover:text-ink hover:underline"
          >
            {t.auth.profile}
          </Link>
        </div>

        {statToShow ? (
          <dl className="grid grid-cols-3 gap-3 border-t border-line/70 pt-3 tabular-nums">
            <div>
              <dt className="text-xs text-muted">{t.publicProfile.stats.place}</dt>
              <dd className="mt-0.5 text-lg font-bold text-accent">
                {statToShow.place ? `#${statToShow.place}` : "—"}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted">{t.publicProfile.stats.points}</dt>
              <dd className="mt-0.5 text-lg font-bold text-ink">{statToShow.points}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">{t.publicProfile.stats.winRate}</dt>
              <dd className="mt-0.5 text-lg font-bold text-ink">
                {statToShow.winRate === null
                  ? "—"
                  : `${String(statToShow.winRate).replace(".", ",")}%`}
              </dd>
            </div>
          </dl>
        ) : (
          <div className="flex items-center justify-between gap-3 border-t border-line/70 pt-3">
            <p className="text-sm text-muted">{t.publicProfile.statsEmpty}</p>
            <Link href="/predictions" className={buttonClasses("secondary", "", "sm")}>
              {t.home.ctaUser}
            </Link>
          </div>
        )}
      </div>

      {/* Football Manager club status */}
      <div className="flex flex-col justify-between gap-3 rounded-md border border-line bg-surface p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">
            {t.home.myClub}
          </h2>
          <Link
            href="/manager"
            className="text-xs font-medium text-muted underline-offset-4 hover:text-ink hover:underline"
          >
            {club ? t.home.openManager : t.home.createClubCta}
          </Link>
        </div>

        {club ? (
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center gap-3">
              <ClubBadge
                logoUrl={club.logoUrl}
                primary={club.primaryColor}
                secondary={club.secondaryColor}
                name={club.name}
                size="sm"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-ink">{club.name}</p>
                <p className="text-xs text-muted tabular-nums">
                  {clubView?.leagueNumber !== null && clubView?.leagueNumber !== undefined
                    ? t.manager.hub.leagueLine.replace("{n}", String(clubView.leagueNumber))
                    : t.manager.hub.waitingLeague}{" "}
                  ·{" "}
                  <span className={club.budget < 0 ? "text-danger" : "text-ink"}>
                    {formatMoney(club.budget, locale, t.manager.money.format)}
                  </span>
                </p>
              </div>
              {nextMatch && (
                <Link
                  href="/manager/lineup"
                  className={`shrink-0 rounded-sm border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                    lineupSent
                      ? "border-success/40 bg-success/15 text-success-ink"
                      : "border-accent/40 bg-accent/10 text-accent hover:bg-accent/20"
                  }`}
                >
                  {lineupSent ? t.home.lineupSentStatus : t.home.lineupAutoStatus}
                </Link>
              )}
            </div>
            {nextMatch && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line/70 pt-2 text-xs text-muted tabular-nums">
                <p className="min-w-0 truncate">
                  {t.manager.hub.nextMatch}:{" "}
                  <span className="font-medium text-ink">
                    {nextMatch.home.name} — {nextMatch.away.name}
                  </span>{" "}
                  · {formatDateTime(nextMatch.kickoffAt, offset, locale)}
                </p>
              </div>
            )}
          </div>
        ) : (
          <div className="flex items-center justify-between gap-3 border-t border-line/70 pt-3">
            <p className="text-sm text-muted">{t.home.noClubYet}</p>
            <Link href="/manager" className={buttonClasses("secondary", "", "sm")}>
              {t.home.createClubCta}
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}
