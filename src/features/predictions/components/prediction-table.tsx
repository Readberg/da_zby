"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ResultBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ClubLogo } from "@/components/ui/club-logo";
import { Input } from "@/components/ui/field";
import { EVENTS, track } from "@/lib/analytics";
import { ApiClientError, api } from "@/lib/api-client";
import { tmaHaptic } from "@/lib/telegram-miniapp";
import { formatDateTime } from "@/lib/local-time";
import { CountUp } from "@/components/ui/count-up";
import { pointsWord } from "@/lib/plural";
import type { MatchView, PageClub } from "@/server/services/predictions";
import { useMessages, useLocale } from "@/i18n/client";

type Entry = { home: string; away: string };

function ClubName({
  club,
  align,
  className = "",
}: {
  club: PageClub;
  align: "left" | "right";
  className?: string;
}) {
  return (
    <span
      className={`flex min-w-0 items-center gap-2 ${align === "right" ? "sm:flex-row-reverse sm:text-right" : ""} ${className}`}
    >
      <ClubLogo src={club.logoUrl} name={club.name} size={32} />
      <span className="truncate font-semibold">{club.name}</span>
    </span>
  );
}

function parseScore(value: string): number | null | "invalid" {
  if (value.trim() === "") return null;
  const n = Number(value);
  return Number.isInteger(n) && n >= 0 && n <= 99 ? n : "invalid";
}

/**
 * The matches of one tour with a score field pair per match. Only matches that still accept
 * predictions are editable; others show the visitor's saved score, the final score and the points.
 */
export function PredictionTable({
  tourId,
  matches,
  signedIn,
  offsetMinutes,
  open,
  loginHref,
  ratingHref,
}: {
  tourId: string;
  matches: MatchView[];
  signedIn: boolean;
  offsetMinutes: number;
  open: boolean;
  loginHref: string;
  /** Where the table of this tour lives (shown with the tour result). */
  ratingHref?: string;
}) {
  const locale = useLocale();
  const t = useMessages();
  const router = useRouter();
  const saved = (match: MatchView): Entry => ({
    home: match.prediction ? String(match.prediction.homeScore) : "",
    away: match.prediction ? String(match.prediction.awayScore) : "",
  });
  const [entries, setEntries] = useState<Record<string, Entry>>(() =>
    Object.fromEntries(matches.map((m) => [m.id, saved(m)])),
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; failed: boolean } | null>(null);

  const canEdit = signedIn && open;
  const editableMatches = matches.filter((m) => m.editable);

  function change(matchId: string, side: keyof Entry, value: string) {
    setEntries((current) => ({
      ...current,
      [matchId]: { ...(current[matchId] ?? { home: "", away: "" }), [side]: value },
    }));
    setErrors((current) => {
      const rest = { ...current };
      delete rest[matchId];
      return rest;
    });
    setMessage(null);
  }

  function pending() {
    const items: { matchId: string; homeScore: number; awayScore: number }[] = [];
    const problems: Record<string, string> = {};
    for (const match of editableMatches) {
      const entry = entries[match.id] ?? { home: "", away: "" };
      const home = parseScore(entry.home);
      const away = parseScore(entry.away);
      if (home === "invalid" || away === "invalid") {
        problems[match.id] = t.predictions.scoreError;
      } else if ((home === null) !== (away === null)) {
        problems[match.id] = t.predictions.bothNumbers;
      } else if (home !== null && away !== null) {
        const before = match.prediction;
        if (!before || before.homeScore !== home || before.awayScore !== away) {
          items.push({ matchId: match.id, homeScore: home, awayScore: away });
        }
      }
    }
    return { items, problems };
  }

  const dirty =
    canEdit &&
    (() => {
      const { items, problems } = pending();
      return items.length > 0 || Object.keys(problems).length > 0;
    })();

  // What the visitor earned in this tour, once matches have been played.
  const earned = matches.reduce(
    (sum, m) => {
      const p = m.prediction;
      if (m.status !== "finished" || !p?.result) return sum;
      return {
        points: sum.points + (p.points ?? 0),
        exact: sum.exact + (p.result === "exact" ? 1 : 0),
        outcome: sum.outcome + (p.result === "outcome" ? 1 : 0),
      };
    },
    { points: 0, exact: 0, outcome: 0 },
  );
  const hasResult = matches.some((m) => m.status === "finished" && m.prediction?.result);

  /** "saved" / "unsaved" / null for the small status under each editable pair of fields. */
  function chip(match: MatchView): "saved" | "unsaved" | null {
    const entry = entries[match.id] ?? { home: "", away: "" };
    const home = parseScore(entry.home);
    const away = parseScore(entry.away);
    const before = match.prediction;
    if (home === null && away === null) return null;
    if (before && home === before.homeScore && away === before.awayScore) return "saved";
    return "unsaved";
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const { items, problems } = pending();
    setErrors(problems);
    if (Object.keys(problems).length > 0) {
      setMessage({ text: t.predictions.checkScores, failed: true });
      return;
    }
    if (items.length === 0) return;

    setBusy(true);
    setMessage(null);
    try {
      await api("/predictions", { method: "PUT", json: { tourId, items } });
      track(EVENTS.predictionSaved, { count: items.length });
      setMessage({ text: t.predictions.saved, failed: false });
      tmaHaptic("success");
      router.refresh();
    } catch (cause) {
      const isClosed =
        cause instanceof ApiClientError && cause.problem.code === "predictions.closed";
      track(EVENTS.predictionFailed, { reason: isClosed ? "closed" : "error" });
      setMessage({
        text: isClosed ? t.predictions.closedNow : t.predictions.saveFailed,
        failed: true,
      });
      tmaHaptic("error");
      if (isClosed) router.refresh();
    } finally {
      setBusy(false);
    }
  }

  if (matches.length === 0) return <p className="text-muted">{t.predictions.noMatches}</p>;

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      {!signedIn && open && (
        <p className="rounded-md border border-line bg-surface px-4 py-3 text-sm text-muted">
          {t.predictions.guestPrompt}{" "}
          <Link href={loginHref} className="font-medium text-accent underline underline-offset-4">
            {t.auth.login}
          </Link>
        </p>
      )}

      {signedIn && hasResult && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-line bg-surface px-4 py-3">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm tabular-nums">
            <span className="text-xs font-medium uppercase tracking-wider text-muted">
              {t.predictions.tourResult}
            </span>
            <span className="font-semibold text-ink">
              <span className="text-accent">
                <CountUp value={earned.points} />
              </span>{" "}
              {pointsWord(earned.points, locale)}
              {t.predictions.tourResultText
                .replace("{exact}", String(earned.exact))
                .replace("{outcome}", String(earned.outcome))}
            </span>
          </div>
          {ratingHref && (
            <Link
              href={ratingHref}
              className="text-xs font-medium text-muted underline-offset-4 hover:text-ink hover:underline"
            >
              {t.predictions.tourTable}
            </Link>
          )}
        </div>
      )}

      {(() => {
        const groups: { label: string; items: MatchView[] }[] = [];
        for (const match of matches) {
          const label = formatDateTime(match.kickoffAt, offsetMinutes, locale);
          const last = groups[groups.length - 1];
          if (last && last.label === label) last.items.push(match);
          else groups.push({ label, items: [match] });
        }

        return (
          <div className="overflow-hidden rounded-md border border-line bg-surface">
            {groups.map((group, groupIndex) => (
              <div
                key={`${group.label}-${groupIndex}`}
                className={groupIndex > 0 ? "border-t border-line" : undefined}
              >
                <div className="border-b border-line/70 bg-surface-alt/60 px-3 py-1.5 text-xs font-medium text-muted tabular-nums sm:px-4">
                  {group.label}
                </div>
                <ul className="divide-y divide-line/70">
                  {group.items.map((match) => {
                    const entry = entries[match.id] ?? { home: "", away: "" };
                    const editable = canEdit && match.editable;
                    const finished = match.status === "finished";
                    const statusChip = editable && !errors[match.id] ? chip(match) : null;
                    const nonScheduled = match.status !== "scheduled" && !finished;

                    return (
                      <li
                        key={match.id}
                        className="flex flex-col gap-1.5 px-3 py-2.5 transition-colors hover:bg-surface-hover/50 sm:px-4"
                      >
                        <div className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1.5 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_minmax(11rem,auto)] md:gap-x-4">
                          <ClubName
                            club={match.home}
                            align="right"
                            className="col-start-1 row-start-1"
                          />

                          {/* Center: score inputs (open), actual score (finished), or locked prediction */}
                          {editable ? (
                            <div className="col-start-2 row-span-2 row-start-1 flex flex-col items-center gap-1 sm:flex-row sm:gap-1.5 md:col-start-2 md:row-span-1">
                              <Input
                                aria-label={`${t.predictions.goalsOf} ${match.home.name}`}
                                type="number"
                                inputMode="numeric"
                                min={0}
                                max={99}
                                value={entry.home}
                                invalid={Boolean(errors[match.id])}
                                onChange={(e) => change(match.id, "home", e.target.value)}
                                className="min-h-9 w-12 px-1 text-center text-sm font-semibold tabular-nums"
                              />
                              <span aria-hidden="true" className="hidden text-muted sm:inline">
                                :
                              </span>
                              <Input
                                aria-label={`${t.predictions.goalsOf} ${match.away.name}`}
                                type="number"
                                inputMode="numeric"
                                min={0}
                                max={99}
                                value={entry.away}
                                invalid={Boolean(errors[match.id])}
                                onChange={(e) => change(match.id, "away", e.target.value)}
                                className="min-h-9 w-12 px-1 text-center text-sm font-semibold tabular-nums"
                              />
                            </div>
                          ) : finished ? (
                            <span className="col-start-2 row-span-2 row-start-1 inline-flex min-w-18 flex-col items-center justify-center rounded-sm border border-line/80 bg-surface-alt px-2.5 py-1 text-center tabular-nums md:col-start-2 md:row-span-1 md:min-w-20">
                              <span className="text-[10px] font-medium leading-none text-muted">
                                {t.predictions.final}:{" "}
                                <strong className="mt-0.5 block text-sm font-bold leading-tight text-ink sm:text-base">
                                  {match.homeScore} : {match.awayScore}
                                </strong>
                              </span>
                            </span>
                          ) : (
                            <span
                              className="col-start-2 row-span-2 row-start-1 inline-flex min-w-16 items-center justify-center rounded-sm border border-line/60 bg-bg px-2.5 py-1 text-center text-sm font-semibold text-ink tabular-nums md:col-start-2 md:row-span-1 md:min-w-20"
                              aria-label={t.predictions.yourPrediction}
                            >
                              {match.prediction
                                ? `${match.prediction.homeScore} : ${match.prediction.awayScore}`
                                : "– : –"}
                            </span>
                          )}

                          <ClubName
                            club={match.away}
                            align="left"
                            className="col-start-1 row-start-2 md:col-start-3 md:row-start-1"
                          />

                          {/* Secondary status / user prediction & points column */}
                          <div className="col-span-2 flex flex-wrap items-center justify-between gap-x-2.5 gap-y-1 border-t border-line/40 pt-1.5 text-xs tabular-nums md:col-span-1 md:col-start-4 md:row-start-1 md:justify-end md:border-0 md:pt-0">
                            {finished ? (
                              match.prediction ? (
                                <>
                                  <span className="text-muted">
                                    {t.predictions.yourPrediction}:{" "}
                                    <span
                                      aria-label={t.predictions.yourPrediction}
                                      className="font-semibold text-ink"
                                    >
                                      {match.prediction.homeScore} : {match.prediction.awayScore}
                                    </span>
                                  </span>
                                  {match.prediction.result && (
                                    <ResultBadge result={match.prediction.result} />
                                  )}
                                  {match.prediction.result && (
                                    <span className="text-muted">
                                      {t.predictions.points}:{" "}
                                      <strong className="text-accent">
                                        {match.prediction.points ?? 0}
                                      </strong>
                                    </span>
                                  )}
                                </>
                              ) : (
                                <span className="text-muted">{t.predictions.noneMade}</span>
                              )
                            ) : (
                              <>
                                {nonScheduled && (
                                  <span className="rounded-sm border border-line bg-surface-alt px-1.5 py-0.5 text-[11px] text-muted">
                                    {t.predictions.matchStatuses[match.status]}
                                  </span>
                                )}
                                {statusChip && (
                                  <span
                                    className={`font-medium ${statusChip === "saved" ? "text-success-ink" : "text-accent"}`}
                                  >
                                    {statusChip === "saved"
                                      ? t.predictions.savedChip
                                      : t.predictions.notSaved}
                                  </span>
                                )}
                                {!editable && !nonScheduled && (
                                  <span className="text-muted">
                                    {match.prediction
                                      ? t.predictions.savedChip
                                      : t.predictions.noneMade}
                                  </span>
                                )}
                              </>
                            )}
                          </div>
                        </div>

                        {errors[match.id] && (
                          <p role="alert" className="text-center text-xs text-danger">
                            {errors[match.id]}
                          </p>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        );
      })()}

      {canEdit && editableMatches.length > 0 && (
        <div className="sticky bottom-16 z-20 flex flex-wrap items-center gap-3 rounded-md border border-line bg-bg px-4 py-2.5 lg:static lg:border-0 lg:bg-transparent lg:p-0">
          <Button type="submit" loading={busy} disabled={!dirty}>
            {t.predictions.save}
          </Button>
          {message && (
            <p
              role={message.failed ? "alert" : "status"}
              className={message.failed ? "text-sm text-danger" : "text-sm text-success-ink"}
            >
              {message.text}
            </p>
          )}
        </div>
      )}
    </form>
  );
}
