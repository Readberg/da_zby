import type { ReactNode } from "react";
import { Avatar } from "@/components/ui/avatar";
import { ProfileStats } from "@/features/rating/components/profile-stats";
import { countryName } from "@/lib/countries";
import { formatDate } from "@/lib/time";
import type { PublicProfile } from "@/server/services/public-profiles";
import type { StatsRow } from "@/server/services/rating";
import { getMessages, getLocale } from "@/i18n/server";

/** What everybody sees on a profile; the owner gets the same view plus an action slot. */
export function ProfileView({
  profile,
  stats,
  actions,
}: {
  profile: PublicProfile;
  stats: StatsRow[];
  actions?: ReactNode;
}) {
  const locale = getLocale();
  const t = getMessages();
  const place = [
    profile.countryCode ? countryName(profile.countryCode, locale) : null,
    profile.city,
  ]
    .filter(Boolean)
    .join(", ");

  const totalPoints = stats.reduce((sum, row) => sum + row.points, 0);
  const totalPredictions = stats.reduce((sum, row) => sum + row.predictionsCount, 0);
  const totalWins = stats.reduce((sum, row) => sum + row.winsCount, 0);
  const overallWinRate =
    totalPredictions > 0 ? Math.round((totalWins / totalPredictions) * 1000) / 10 : null;
  const bestPlace = stats.reduce<number | null>(
    (best, row) => (row.place !== null && (best === null || row.place < best) ? row.place : best),
    null,
  );

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-center gap-4 border-b border-line pb-5">
        <Avatar src={profile.avatarUrl} name={profile.nickname} size="lg" />
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-h1 font-bold text-ink">{profile.nickname}</h1>
          {(profile.fullName || place) && (
            <p className="mt-0.5 text-sm text-muted">
              {[profile.fullName, place].filter(Boolean).join(" · ")}
            </p>
          )}
        </div>
        {actions && <div className="shrink-0">{actions}</div>}
      </header>

      {profile.about && (
        <p className="max-w-prose whitespace-pre-line text-sm text-ink">{profile.about}</p>
      )}

      {stats.length > 0 && (
        <div className="flex flex-col gap-2">
          <p className="text-xs font-medium text-muted">
            {stats.length === 1
              ? `${stats[0].tournamentName} · ${stats[0].seasonName}`
              : `${stats[0].tournamentName} · ${stats.map((s) => s.seasonName).join(", ")}`}
          </p>
          <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-md border border-line bg-line tabular-nums sm:grid-cols-4">
            <div className="bg-surface px-4 py-3">
              <dt className="text-xs text-muted">{t.publicProfile.stats.place}</dt>
              <dd className="mt-0.5 text-xl font-bold text-accent">
                {bestPlace ? `#${bestPlace}` : "—"}
              </dd>
            </div>
            <div className="bg-surface px-4 py-3">
              <dt className="text-xs text-muted">{t.publicProfile.stats.points}</dt>
              <dd className="mt-0.5 text-xl font-bold text-ink">{totalPoints}</dd>
            </div>
            <div className="bg-surface px-4 py-3">
              <dt className="text-xs text-muted">{t.publicProfile.stats.predictions}</dt>
              <dd className="mt-0.5 text-xl font-bold text-ink">{totalPredictions}</dd>
            </div>
            <div className="bg-surface px-4 py-3">
              <dt className="text-xs text-muted">{t.publicProfile.stats.winRate}</dt>
              <dd className="mt-0.5 text-xl font-bold text-ink">
                {overallWinRate === null ? "—" : `${String(overallWinRate).replace(".", ",")}%`}
              </dd>
            </div>
          </dl>
        </div>
      )}

      <section aria-labelledby="profile-stats-title" className="flex flex-col gap-3">
        <h2 id="profile-stats-title" className="text-h3 font-semibold text-ink">
          {t.publicProfile.statsTitle}
        </h2>
        <ProfileStats rows={stats} />
      </section>

      <dl className="flex flex-wrap gap-x-6 gap-y-1.5 border-t border-line pt-4 text-xs text-muted">
        {profile.contact && (
          <div className="flex gap-x-1.5">
            <dt>{t.publicProfile.contact}:</dt>
            <dd className="text-ink">{profile.contact}</dd>
          </div>
        )}
        <div className="flex gap-x-1.5">
          <dt>{t.publicProfile.registered}:</dt>
          <dd>{formatDate(profile.createdAt, undefined, locale)}</dd>
        </div>
        {profile.lastLoginAt && (
          <div className="flex gap-x-1.5">
            <dt>{t.publicProfile.lastLogin}:</dt>
            <dd>{formatDate(profile.lastLoginAt, undefined, locale)}</dd>
          </div>
        )}
      </dl>
    </div>
  );
}
