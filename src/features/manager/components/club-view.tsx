import { DormantBanner } from "./dormant-banner";
import Link from "next/link";
import { SettingsIcon } from "@/components/ui/icons";
import { getLocale, getMessages } from "@/i18n/server";
import { formatDateTime } from "@/lib/local-time";
import { formatMoney } from "@/lib/manager/money-format";
import { lineupDeadline, kickoffPassed } from "@/lib/manager/time-left";
import type { ManagerClubView } from "@/server/api/v1/schemas/manager";
import { ClubBadge } from "./club-badge";
import { ClubKit } from "./club-kit";
import { Countdown } from "./countdown";
import { FormBadges } from "./form-badges";
import { FriendlyButton } from "./friendly-button";
import { HelpHint } from "./help-hint";
import { LogoUploader } from "./logo-uploader";
import { MatchTitle } from "./match-link";
import { PlayerLink } from "./player-link";
import { SendLineupButton } from "./send-lineup-button";
import { SquadTable } from "./squad-table";

export type ClubStandingSummary = {
  position: number;
  total: number;
  points: number;
  played: number;
  form: ("W" | "D" | "L")[];
};

/** The preseason: no matches of the league, a friendly instead, and the end date. */
function Preseason({ view, offsetMinutes }: { view: ManagerClubView; offsetMinutes: number }) {
  const t = getMessages().manager;
  if (view.phase !== "preseason" || !view.preseasonEndsAt) return null;
  return (
    <section
      aria-labelledby="preseason-title"
      className="flex flex-col gap-3 rounded-md border border-accent/50 bg-surface p-4"
    >
      <h3 id="preseason-title" className="text-h3 font-semibold text-ink">
        {t.season.preseasonTitle}
      </h3>
      <p className="max-w-prose text-sm text-muted">
        {t.season.preseasonText.replace(
          "{date}",
          formatDateTime(view.preseasonEndsAt, offsetMinutes, getLocale()),
        )}
      </p>
      <FriendlyButton />
    </section>
  );
}

/** Players who retire at the end of the season: the owner is told in advance. */
function Retiring({ view }: { view: ManagerClubView }) {
  const t = getMessages().manager;
  const retiring = view.players.filter((p) => p.retiring);
  if (retiring.length === 0) return null;
  return (
    <section
      aria-labelledby="retiring-title"
      className="flex flex-col gap-2 rounded-md border border-line bg-surface p-4"
    >
      <h3 id="retiring-title" className="text-sm font-semibold text-ink">
        {t.season.retiringTitle}
      </h3>
      <p className="text-xs text-muted">{t.season.retiringText}</p>
      <ul className="flex flex-col gap-1 text-sm">
        {retiring.map((player) => (
          <li key={player.id}>
            <PlayerLink id={player.id} name={`${player.firstName} ${player.lastName}`}>
              {player.firstName} {player.lastName}
            </PlayerLink>{" "}
            <span className="text-xs text-muted">
              ({t.positionShort[player.position]}, {t.ageYears.replace("{n}", String(player.age))})
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The next match of my club: when, against whom, and the two timers (to the match, to the lineup deadline). */
function NextMatch({
  view,
  offsetMinutes,
  sentAt,
}: {
  view: ManagerClubView;
  offsetMinutes: number;
  sentAt: string | null;
}) {
  const t = getMessages().manager;
  const homeMsg = getMessages().home;
  const match = view.nextMatch;
  if (!view.club) return null;
  if (view.leagueNumber === null) {
    return (
      <p role="status" className="rounded-md border border-line bg-surface p-4 text-sm text-muted">
        {t.hub.waitingLeague}
      </p>
    );
  }
  const deadline = match ? lineupDeadline(match.kickoffAt).toISOString() : null;
  const deadlinePassed = match ? kickoffPassed(deadline ?? match.kickoffAt) : false;

  return (
    <section
      aria-labelledby="next-match-title"
      className="flex flex-col gap-3 rounded-md border border-line bg-surface p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h3
            id="next-match-title"
            className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted"
          >
            {t.hub.nextMatch}
            <HelpHint faq="matches">{t.scheduleNote}</HelpHint>
          </h3>
          {match && (
            <span
              className={`inline-flex items-center rounded-sm border px-2 py-0.5 text-[11px] font-medium ${
                sentAt
                  ? "border-success/40 bg-success/15 text-success-ink"
                  : "border-accent/40 bg-accent/10 text-accent"
              }`}
            >
              {sentAt ? homeMsg.lineupSentStatus : homeMsg.lineupAutoStatus}
            </span>
          )}
        </div>
        {match && (
          <p className="text-xs text-muted tabular-nums">
            {t.hub.round.replace("{n}", String(match.round))} ·{" "}
            {formatDateTime(match.kickoffAt, offsetMinutes, getLocale())} ·{" "}
            {match.home.clubId === view.club.id ? t.hub.home : t.hub.away}
          </p>
        )}
      </div>

      {match ? (
        <>
          <MatchTitle match={match} mineId={view.club.id} />
          {kickoffPassed(match.kickoffAt) && (
            <p role="status" className="text-xs text-muted">
              {t.season.resultSoon}
            </p>
          )}
          <dl className="grid gap-3 border-t border-line/70 pt-3 text-sm tabular-nums sm:grid-cols-2">
            <div className="flex items-baseline justify-between gap-3 sm:block">
              <dt className="text-xs text-muted">{t.timer.untilMatch}</dt>
              <dd className="text-lg font-bold text-ink">
                <Countdown to={match.kickoffAt} />
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-3 sm:block">
              <dt className="text-xs text-muted">{t.timer.untilLock}</dt>
              <dd className="text-lg font-bold text-accent">
                {deadline && <Countdown to={deadline} />}
              </dd>
            </div>
          </dl>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            {!deadlinePassed && (
              <SendLineupButton
                lockText={deadline ? formatDateTime(deadline, offsetMinutes, getLocale()) : null}
                sentText={sentAt ? formatDateTime(sentAt, offsetMinutes, getLocale()) : null}
              />
            )}
            {/* Avoid duplicating the lineup link when SendLineupButton already routes to /manager/lineup */}
            {(!sentAt || deadlinePassed) && (
              <Link
                href="/manager/lineup"
                className="text-sm font-medium text-accent underline-offset-4 hover:underline"
              >
                {t.hub.lineup}
              </Link>
            )}
          </div>
        </>
      ) : (
        <p className="text-sm text-muted">{t.hub.noNextMatch}</p>
      )}
    </section>
  );
}

/** My club: its name, kit, league, next match and the squad with the state of every player. */
export function ClubView({
  view,
  offsetMinutes,
  userId,
  lineupSentAt = null,
  standing = null,
}: {
  view: ManagerClubView;
  offsetMinutes: number;
  userId: string;
  /** When the club last sent a lineup (ISO), or null if it never did. */
  lineupSentAt?: string | null;
  standing?: ClubStandingSummary | null;
}) {
  const t = getMessages().manager;
  const locale = getLocale();
  const { club, players } = view;
  if (!club) return null;
  const country = t.countries[club.country as keyof typeof t.countries] ?? club.country;

  return (
    <div className="flex flex-col gap-6">
      {club.dormant && <DormantBanner />}

      <div className="flex flex-col gap-4 rounded-md border border-line bg-surface p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex shrink-0 items-center gap-3">
            <ClubBadge
              logoUrl={club.logoUrl}
              primary={club.primaryColor}
              secondary={club.secondaryColor}
              name={club.name}
              size="md"
            />
            <ClubKit
              primary={club.primaryColor}
              secondary={club.secondaryColor}
              label={t.kitLabel}
              size={84}
            />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-h2 font-bold text-ink">{club.name}</h2>
            <p className="text-xs text-muted">
              {t.clubFrom.replace("{city}", club.city.name).replace("{country}", country)}
              {view.leagueNumber !== null &&
                ` · ${t.hub.leagueLine.replace("{n}", String(view.leagueNumber))}${
                  view.season ? ` · ${t.season.label.replace("{n}", String(view.season))}` : ""
                }`}
            </p>
            {standing && standing.form.length > 0 && (
              <div className="mt-2 flex items-center gap-2">
                <span className="text-xs text-muted">{t.table.columns.form}:</span>
                <FormBadges results={standing.form} />
              </div>
            )}
          </div>
          <details className="relative self-start">
            <summary className="inline-flex h-8 cursor-pointer list-none items-center gap-1.5 rounded-sm border border-line bg-bg px-2.5 text-xs font-medium text-muted transition-colors hover:border-muted/60 hover:bg-surface-hover hover:text-ink">
              <SettingsIcon className="h-3.5 w-3.5" />
              {club.logoUrl ? t.logo.replace : t.logo.upload}
            </summary>
            <div className="mt-2 rounded-md border border-line bg-bg p-3 sm:absolute sm:right-0 sm:z-20 sm:w-72">
              <LogoUploader userId={userId} logoUrl={club.logoUrl} />
            </div>
          </details>
        </div>

        <dl
          className={`grid grid-cols-2 gap-3 border-t border-line pt-3 text-sm tabular-nums ${
            standing ? "sm:grid-cols-4" : "sm:grid-cols-3"
          }`}
        >
          {standing && (
            <div>
              <dt className="text-xs text-muted">{t.table.title}</dt>
              <dd className="mt-0.5 font-semibold">
                <Link href="/manager/table" className="text-ink hover:text-accent">
                  <span className="text-accent">#{standing.position}</span>
                  <span className="text-xs font-normal text-muted">
                    {" "}
                    / {standing.total} · {standing.points} {t.table.columns.points}
                  </span>
                </Link>
              </dd>
            </div>
          )}
          <div>
            <dt className="text-xs text-muted">{t.money.budget}</dt>
            <dd className="mt-0.5 font-semibold">
              <Link href="/manager/finance" className="hover:text-accent">
                <span className={club.budget < 0 ? "text-danger" : "text-ink"}>
                  {formatMoney(club.budget, locale, t.money.format)}
                </span>
              </Link>
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted">{t.rating.title}</dt>
            <dd className="mt-0.5 font-semibold">
              <Link href="/manager/rating" className="text-ink hover:text-accent">
                {t.rating.clubLine
                  .replace("{elo}", String(club.elo))
                  .replace("{peak}", String(club.eloPeak))}
              </Link>
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted">{t.squadTitle}</dt>
            <dd className="mt-0.5 font-semibold text-ink">
              {t.squadCount.replace("{n}", String(players.length))}
            </dd>
          </div>
        </dl>
      </div>

      {club.budget < 0 && (
        <p role="alert" className="text-sm text-danger">
          {t.money.debt}
        </p>
      )}
      <Preseason view={view} offsetMinutes={offsetMinutes} />
      <NextMatch view={view} offsetMinutes={offsetMinutes} sentAt={lineupSentAt} />
      <Retiring view={view} />

      <section aria-labelledby="squad-title" className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between gap-2">
          <h3 id="squad-title" className="text-h3 font-semibold text-ink">
            {t.squadTitle}
          </h3>
          <p className="text-xs text-muted">
            {t.squadCount.replace("{n}", String(players.length))}
          </p>
        </div>
        <SquadTable players={players} />
      </section>
    </div>
  );
}
