import { ProgressBar } from "@/components/ui/progress-bar";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { formatDateTime } from "@/lib/local-time";
import { formatMoney } from "@/lib/manager/money-format";
import type { Player } from "@/server/api/v1/schemas/manager";
import type { PlayerStats } from "@/server/api/v1/schemas/manager-stats";
import { isInjuredNow } from "../injuries";
import { HelpHint } from "./help-hint";
import { PlayerStatsBlock } from "./player-stats";

/**
 * One player dossier: identity, ratings & value, condition, attributes, season stats, and training.
 * Used both inside the slide-over drawer and on the dedicated player page.
 */
export function PlayerCardBody({
  player,
  t,
  locale,
  offsetMinutes,
  headingLevel = 2,
  stats = null,
}: {
  player: Player;
  stats?: PlayerStats | null;
  t: Dictionary["manager"];
  locale: Locale;
  offsetMinutes: number;
  headingLevel?: 2 | 3;
}) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  const attributeName = (key: string) => t.attributes[key as keyof typeof t.attributes] ?? key;
  const injured = isInjuredNow(player.injuredUntil);
  const country = t.countries[player.citizenship as keyof typeof t.countries] ?? player.citizenship;

  return (
    <div className="flex flex-col gap-5">
      {/* 1. Identity & club affiliation */}
      <header className="flex flex-col gap-1 border-b border-line pb-4 pr-10">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-sm border border-line bg-surface px-1.5 py-0.5 text-[11px] font-semibold text-muted">
            {t.positionShort[player.position]}
          </span>
          <Heading className="text-h2 font-bold text-ink">
            {player.firstName} {player.lastName}
          </Heading>
        </div>
        <p className="text-xs text-muted">
          {t.positions[player.position]} · {t.ageYears.replace("{n}", String(player.age))} ·{" "}
          {t.citizenship}: {country}
          {player.academyClubName && ` · ${t.academy}: ${player.academyClubName}`}
        </p>
        {(injured || player.retiring) && (
          <div className="mt-1 flex flex-wrap gap-2 text-xs">
            {injured && (
              <p
                role="status"
                className="rounded-sm border border-danger/40 bg-danger/10 px-2 py-0.5 font-medium text-danger"
              >
                {t.injuredUntil.replace(
                  "{date}",
                  formatDateTime(player.injuredUntil!, offsetMinutes, locale),
                )}
              </p>
            )}
            {player.retiring && (
              <p className="rounded-sm border border-accent/40 bg-accent/10 px-2 py-0.5 font-medium text-accent">
                {t.season.retiringBadge}
              </p>
            )}
          </div>
        )}
      </header>

      {/* 2. Overall, actual rating, and market value */}
      <dl className="grid grid-cols-3 gap-px overflow-hidden rounded-md border border-line bg-line tabular-nums">
        <div className="bg-surface px-3 py-2.5">
          <dt className="text-[11px] font-medium text-muted">{t.playerOverall}</dt>
          <dd className="mt-0.5 text-xl font-bold text-accent">{player.overall}</dd>
        </div>
        <div className="bg-surface px-3 py-2.5">
          <dt className="flex items-center gap-1 text-[11px] font-medium text-muted">
            <span className="truncate">{t.playerReal}</span>
            <HelpHint faq="squad">{t.realHint}</HelpHint>
          </dt>
          <dd className="mt-0.5 text-xl font-bold text-ink">{player.real.toFixed(1)}</dd>
        </div>
        <div className="bg-surface px-3 py-2.5">
          <dt className="text-[11px] font-medium text-muted">{t.money.nominal}</dt>
          <dd className="mt-0.5 truncate text-base font-semibold leading-7 text-ink">
            {formatMoney(player.nominal, locale, t.money.format)}
          </dd>
        </div>
      </dl>

      {/* 3. Condition (Form, Fitness, Morale) */}
      <section aria-labelledby="condition-title" className="flex flex-col gap-2.5">
        <h3 id="condition-title" className="text-sm font-semibold text-ink">
          {t.condition.title}
        </h3>
        <div className="grid gap-3 rounded-md border border-line bg-surface p-3.5 sm:grid-cols-3">
          <ProgressBar label={t.condition.form} value={player.form} tone="auto" />
          <ProgressBar label={t.condition.fitness} value={player.fitness} tone="auto" />
          <ProgressBar label={t.condition.morale} value={player.morale} tone="auto" />
        </div>
      </section>

      {/* 4. Attributes */}
      <section aria-labelledby="attributes-title" className="flex flex-col gap-2.5">
        <h3 id="attributes-title" className="text-sm font-semibold text-ink">
          {t.attributesTitle}
        </h3>
        <ul className="grid gap-x-5 gap-y-2.5 rounded-md border border-line bg-surface p-3.5 sm:grid-cols-2">
          {player.attributes.map((attribute) => (
            <li key={attribute.key}>
              <ProgressBar
                label={attributeName(attribute.key)}
                value={attribute.value}
                tone="auto"
              />
            </li>
          ))}
        </ul>
      </section>

      {/* 5. Season statistics */}
      {stats && <PlayerStatsBlock stats={stats} t={t} />}

      {/* 6. Training & additional notes */}
      <div className="flex items-center justify-between gap-2 border-t border-line pt-3 text-xs">
        <span className="text-muted">{t.trainsLabel}</span>
        <span className="font-medium text-ink">
          {player.trainingFocus
            ? (t.attributes[player.trainingFocus as keyof typeof t.attributes] ??
              player.trainingFocus)
            : t.restLabel}
        </span>
      </div>
    </div>
  );
}
