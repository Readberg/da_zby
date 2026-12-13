import Link from "next/link";
import { buttonClasses } from "@/components/ui/button";
import { ClubBadge } from "@/features/manager/components/club-badge";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/local-time";
import { formatMoney } from "@/lib/manager/money-format";
import { getProfileStatsCached } from "@/server/services/rating.cached";
import { getMyClub } from "@/server/services/manager/club";
import type { CurrentUser } from "@/server/services/current-user";
import { getLocale, getMessages } from "@/i18n/server";

/**
 * Personal football hub strip for signed-in users: real rating summary and Football Manager club
 * status + next match, loaded from existing services without inventing any metrics.
 */
export async function MemberSummary({ user }: { user: CurrentUser }) {
  const t = getMessages();
  const locale = getLocale();
  const offset = user.utcOffsetMinutes ?? 180;

  const supabase = await createClient();
  const [stats, clubView] = await Promise.all([
    getProfileStatsCached(user.id).catch(() => []),
    getMyClub(supabase, user.id).catch(() => null),
  ]);

  const latestStat = stats[0] ?? null;
  const club = clubView?.club ?? null;
  const nextMatch = clubView?.nextMatch ?? null;

  return (
    <section aria-label={t.home.hubTitle} className="grid gap-4 md:grid-cols-2">
      {/* Personal rating summary */}
      <div className="flex flex-col justify-between gap-3 rounded-md border border-line bg-surface p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">
            {t.home.myRating}
          </h2>
          <Link
            href="/profile"
            className="text-xs font-medium text-muted underline-offset-4 hover:text-ink hover:underline"
          >
            {t.auth.profile}
          </Link>
        </div>

        {latestStat ? (
          <div className="flex flex-col gap-3">
            <p className="text-xs text-muted">
              {latestStat.tournamentName} · {latestStat.seasonName}
            </p>
            <dl className="grid grid-cols-3 gap-3 tabular-nums">
              <div>
                <dt className="text-xs text-muted">{t.publicProfile.stats.place}</dt>
                <dd className="mt-0.5 text-xl font-bold text-accent">
                  {latestStat.place ? `#${latestStat.place}` : "—"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted">{t.publicProfile.stats.points}</dt>
                <dd className="mt-0.5 text-xl font-bold text-ink">{latestStat.points}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">{t.publicProfile.stats.winRate}</dt>
                <dd className="mt-0.5 text-xl font-bold text-ink">
                  {latestStat.winRate === null
                    ? "—"
                    : `${String(latestStat.winRate).replace(".", ",")}%`}
                </dd>
              </div>
            </dl>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-3">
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
            </div>
            {nextMatch && (
              <p className="border-t border-line/70 pt-2 text-xs text-muted tabular-nums">
                {t.manager.hub.nextMatch}:{" "}
                <span className="font-medium text-ink">
                  {nextMatch.home.name} — {nextMatch.away.name}
                </span>{" "}
                · {formatDateTime(nextMatch.kickoffAt, offset, locale)}
              </p>
            )}
          </div>
        ) : (
          <div className="flex items-center justify-between gap-3">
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
