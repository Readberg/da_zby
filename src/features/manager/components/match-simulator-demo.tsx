"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Label, Select } from "@/components/ui/field";
import { cx } from "@/lib/cx";
import { useLocale } from "@/i18n/client";
import type { Dictionary } from "@/i18n/dictionaries";
import type { Position } from "@/lib/manager/attributes";
import { MENTALITIES, type Mentality } from "@/lib/manager/formations";
import {
  simulateSpatialMatch,
  type SimMatchEvent,
  type SimPlayerInput,
} from "@/lib/manager/match-sim";
import { CLUB_COLORS } from "@/lib/manager/palette";
import { MatchPitchReplay } from "./match-pitch-replay";

type PresetMatch = {
  id: string;
  titleRu: string;
  titleEn: string;
  seed: string;
  homeName: string;
  awayName: string;
  homePrimary: string;
  homeSecondary: string;
  awayPrimary: string;
  awaySecondary: string;
  homeStrength: number;
  awayStrength: number;
  homeMentality: Mentality;
  awayMentality: Mentality;
  homeShape: readonly Position[];
  awayShape: readonly Position[];
};

const SHAPE_442: readonly Position[] = [
  "GK",
  "DEF",
  "DEF",
  "DEF",
  "DEF",
  "MID",
  "MID",
  "MID",
  "MID",
  "FWD",
  "FWD",
];
const SHAPE_433: readonly Position[] = [
  "GK",
  "DEF",
  "DEF",
  "DEF",
  "DEF",
  "MID",
  "MID",
  "MID",
  "FWD",
  "FWD",
  "FWD",
];
const SHAPE_541: readonly Position[] = [
  "GK",
  "DEF",
  "DEF",
  "DEF",
  "DEF",
  "DEF",
  "MID",
  "MID",
  "MID",
  "MID",
  "FWD",
];
const SHAPE_343: readonly Position[] = [
  "GK",
  "DEF",
  "DEF",
  "DEF",
  "MID",
  "MID",
  "MID",
  "MID",
  "FWD",
  "FWD",
  "FWD",
];

const HOME_SURNAMES = [
  "Ковалёв",
  "Новик",
  "Савицкий",
  "Громыко",
  "Климович",
  "Эбонг",
  "Яблонский",
  "Бахар",
  "Скавыш",
  "Лисакович",
  "Морозов",
];

const AWAY_SURNAMES = [
  "Павлюченко",
  "Волков",
  "Поляков",
  "Печенин",
  "Юзепчук",
  "Корзун",
  "Селява",
  "Антилевский",
  "Лаптев",
  "Шикавка",
  "Барковский",
];

const PRESETS: PresetMatch[] = [
  {
    id: "equal",
    titleRu: "Матч 1 · Равные силы (4-4-2 vs 4-4-2)",
    titleEn: "Match 1 · Equal sides (4-4-2 vs 4-4-2)",
    seed: "test-match-equal-01",
    homeName: "ФК Полесье",
    awayName: "ФК Свислочь",
    homePrimary: CLUB_COLORS[2],
    homeSecondary: CLUB_COLORS[10],
    awayPrimary: CLUB_COLORS[5],
    awaySecondary: CLUB_COLORS[11],
    homeStrength: 58,
    awayStrength: 58,
    homeMentality: "balanced",
    awayMentality: "balanced",
    homeShape: SHAPE_442,
    awayShape: SHAPE_442,
  },
  {
    id: "favorite",
    titleRu: "Матч 2 · Фаворит vs Автобус (4-3-3 vs 5-4-1)",
    titleEn: "Match 2 · Favorite vs Park the Bus (4-3-3 vs 5-4-1)",
    seed: "test-match-fav-02",
    homeName: "ФК Минск-Сити",
    awayName: "ФК Бобруйск",
    homePrimary: CLUB_COLORS[0],
    homeSecondary: CLUB_COLORS[11],
    awayPrimary: CLUB_COLORS[6],
    awaySecondary: CLUB_COLORS[2],
    homeStrength: 68,
    awayStrength: 53,
    homeMentality: "attacking",
    awayMentality: "bus",
    homeShape: SHAPE_433,
    awayShape: SHAPE_541,
  },
  {
    id: "shootout",
    titleRu: "Матч 3 · Открытый футбол (3-4-3 Все в атаку)",
    titleEn: "Match 3 · Open shootout (3-4-3 All-out)",
    seed: "test-match-open-03",
    homeName: "ФК Витебск-Про",
    awayName: "ФК Брест-Юнайтед",
    homePrimary: CLUB_COLORS[1],
    homeSecondary: CLUB_COLORS[10],
    awayPrimary: CLUB_COLORS[7],
    awaySecondary: CLUB_COLORS[11],
    homeStrength: 62,
    awayStrength: 61,
    homeMentality: "all_out",
    awayMentality: "all_out",
    homeShape: SHAPE_343,
    awayShape: SHAPE_343,
  },
  {
    id: "tactical",
    titleRu: "Матч 4 · Контратаки (Вперёд vs Защита)",
    titleEn: "Match 4 · Counter-attacking (Offensive vs Defensive)",
    seed: "test-match-tact-04",
    homeName: "ФК Гомель-Стар",
    awayName: "ФК Гродно-Атлетик",
    homePrimary: CLUB_COLORS[4],
    homeSecondary: CLUB_COLORS[11],
    awayPrimary: CLUB_COLORS[8],
    awaySecondary: CLUB_COLORS[11],
    homeStrength: 60,
    awayStrength: 60,
    homeMentality: "offensive",
    awayMentality: "defensive",
    homeShape: SHAPE_433,
    awayShape: SHAPE_442,
  },
];

function makeLineup(
  prefix: string,
  surnames: string[],
  shape: readonly Position[],
  strength: number,
): SimPlayerInput[] {
  return shape.map((position, i) => {
    const jitter = ((i * 7) % 5) - 2;
    const real = Math.max(35, Math.min(92, strength + jitter));
    return {
      id: `${prefix}-${i}`,
      name: `И. ${surnames[i % surnames.length]}`,
      position,
      real,
    };
  });
}

/**
 * Interactive 2D Match Simulator sandbox: 4 ready-to-watch test matches,
 * custom mentality/strength generator, and 100-match balance series test.
 */
export function MatchSimulatorDemo({
  matchPage,
  lineupPage,
}: {
  matchPage: Dictionary["manager"]["matchPage"];
  lineupPage: Dictionary["manager"]["lineupPage"];
}) {
  const locale = useLocale();
  const mp = matchPage;
  const t = { lineupPage };

  const [presetId, setPresetId] = useState<string>(PRESETS[0]!.id);
  const preset = PRESETS.find((p) => p.id === presetId) ?? PRESETS[0]!;

  const [homeStrength, setHomeStrength] = useState(preset.homeStrength);
  const [awayStrength, setAwayStrength] = useState(preset.awayStrength);
  const [homeMentality, setHomeMentality] = useState<Mentality>(preset.homeMentality);
  const [awayMentality, setAwayMentality] = useState<Mentality>(preset.awayMentality);
  const [seedSuffix, setSeedSuffix] = useState(0);
  const [jump, setJump] = useState<{ minute: number; seq: number } | null>(null);
  const [series, setSeries] = useState<{
    homeWins: number;
    draws: number;
    awayWins: number;
    avgGoals: number;
  } | null>(null);

  function pickPreset(next: PresetMatch) {
    setPresetId(next.id);
    setHomeStrength(next.homeStrength);
    setAwayStrength(next.awayStrength);
    setHomeMentality(next.homeMentality);
    setAwayMentality(next.awayMentality);
    setSeedSuffix(0);
    setSeries(null);
    setJump(null);
  }

  const homeLineup = useMemo(
    () => makeLineup(`${preset.id}-h`, HOME_SURNAMES, preset.homeShape, homeStrength),
    [preset.id, preset.homeShape, homeStrength],
  );
  const awayLineup = useMemo(
    () => makeLineup(`${preset.id}-a`, AWAY_SURNAMES, preset.awayShape, awayStrength),
    [preset.id, preset.awayShape, awayStrength],
  );

  const matchSeed = `${preset.seed}:${homeStrength}:${awayStrength}:${homeMentality}:${awayMentality}:${seedSuffix}`;

  const result = useMemo(
    () =>
      simulateSpatialMatch(
        matchSeed,
        { players: homeLineup, mentality: homeMentality },
        { players: awayLineup, mentality: awayMentality },
      ),
    [matchSeed, homeLineup, awayLineup, homeMentality, awayMentality],
  );

  const eventTexts = useMemo(() => {
    const ev = mp.events;
    return result.events.map((event: SimMatchEvent) => {
      const fill = (tpl: string) => tpl.replace("{p}", event.p ?? "").replace("{a}", event.a ?? "");
      switch (event.t) {
        case "goal":
          return fill(event.a ? ev.goalAssist : ev.goal);
        case "save":
          if (!event.p) return ev.saveAnon;
          if (event.d === "catch") return fill(ev.saveCatch);
          if (event.d === "corner") return fill(ev.saveCorner);
          if (event.d === "rebound") return fill(ev.saveRebound);
          return fill(ev.save);
        case "miss":
          return fill(event.p ? ev.miss : ev.missAnon);
        case "yellow_card":
          return fill(ev.yellow_card);
        case "red_card":
          return fill(ev.red_card);
        case "injury":
          return fill(ev.injury);
        default:
          return ev[event.t];
      }
    });
  }, [result.events, mp.events]);

  function run100Series() {
    let homeWins = 0;
    let draws = 0;
    let awayWins = 0;
    let totalGoals = 0;
    for (let i = 0; i < 100; i += 1) {
      const r = simulateSpatialMatch(
        `${matchSeed}:series:${i}`,
        { players: homeLineup, mentality: homeMentality },
        { players: awayLineup, mentality: awayMentality },
      );
      totalGoals += r.homeGoals + r.awayGoals;
      if (r.homeGoals > r.awayGoals) homeWins += 1;
      else if (r.homeGoals < r.awayGoals) awayWins += 1;
      else draws += 1;
    }
    setSeries({
      homeWins,
      draws,
      awayWins,
      avgGoals: Math.round((totalGoals / 100) * 100) / 100,
    });
  }

  return (
    <div className="flex flex-col gap-5">
      {/* 4 preset test matches */}
      <div className="grid gap-2 sm:grid-cols-2">
        {PRESETS.map((item) => {
          const active = item.id === preset.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => pickPreset(item)}
              aria-pressed={active}
              className={cx(
                "flex cursor-pointer flex-col gap-0.5 rounded-md border px-3.5 py-2.5 text-left transition-colors",
                active
                  ? "border-accent bg-accent/10 text-ink"
                  : "border-line bg-surface text-muted hover:border-muted/60 hover:text-ink",
              )}
            >
              <span className="text-xs font-semibold text-ink">
                {locale === "en" ? item.titleEn : item.titleRu}
              </span>
              <span className="text-xs text-muted">
                {item.homeName} ({item.homeStrength}) — {item.awayName} ({item.awayStrength})
              </span>
            </button>
          );
        })}
      </div>

      {/* Tactical controls + regenerate / 100-match playability check */}
      <div className="flex flex-col gap-3 rounded-md border border-line bg-surface p-3.5">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex flex-col gap-1">
            <Label htmlFor="sim-home-ment">
              {preset.homeName}: {t.lineupPage.mentality}
            </Label>
            <Select
              id="sim-home-ment"
              value={homeMentality}
              onChange={(e) => setHomeMentality(e.target.value as Mentality)}
              className="min-h-9 text-xs"
            >
              {MENTALITIES.map((m) => (
                <option key={m} value={m}>
                  {t.lineupPage.mentalities[m]}
                </option>
              ))}
            </Select>
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="sim-away-ment">
              {preset.awayName}: {t.lineupPage.mentality}
            </Label>
            <Select
              id="sim-away-ment"
              value={awayMentality}
              onChange={(e) => setAwayMentality(e.target.value as Mentality)}
              className="min-h-9 text-xs"
            >
              {MENTALITIES.map((m) => (
                <option key={m} value={m}>
                  {t.lineupPage.mentalities[m]}
                </option>
              ))}
            </Select>
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="sim-home-str">
              {preset.homeName}: {locale === "en" ? "Rating" : "Сила"} ({homeStrength})
            </Label>
            <input
              id="sim-home-str"
              type="range"
              min={45}
              max={80}
              value={homeStrength}
              onChange={(e) => setHomeStrength(Number(e.target.value))}
              className="h-9 cursor-pointer accent-accent"
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="sim-away-str">
              {preset.awayName}: {locale === "en" ? "Rating" : "Сила"} ({awayStrength})
            </Label>
            <input
              id="sim-away-str"
              type="range"
              min={45}
              max={80}
              value={awayStrength}
              onChange={(e) => setAwayStrength(Number(e.target.value))}
              className="h-9 cursor-pointer accent-accent"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
          <Button
            type="button"
            size="sm"
            onClick={() => {
              setSeedSuffix((n) => n + 1);
              setJump(null);
            }}
          >
            {locale === "en" ? "Generate new match" : "Сгенерировать новый матч"}
          </Button>
          <Button type="button" size="sm" variant="secondary" onClick={run100Series}>
            {locale === "en" ? "Run 100-match series" : "Прогнать серию 100 матчей"}
          </Button>
          <span className="ml-auto text-sm font-semibold text-ink tabular-nums">
            {locale === "en" ? "Final" : "Итог"}: {result.homeGoals} : {result.awayGoals}
          </span>
        </div>

        {series && (
          <dl className="grid grid-cols-2 gap-2 border-t border-line pt-3 text-xs tabular-nums sm:grid-cols-4">
            <div className="rounded-sm border border-line bg-bg px-3 py-2">
              <dt className="text-muted">{preset.homeName}</dt>
              <dd className="mt-0.5 text-base font-bold text-success-ink">{series.homeWins}%</dd>
            </div>
            <div className="rounded-sm border border-line bg-bg px-3 py-2">
              <dt className="text-muted">{locale === "en" ? "Draws" : "Ничьи"}</dt>
              <dd className="mt-0.5 text-base font-bold text-ink">{series.draws}%</dd>
            </div>
            <div className="rounded-sm border border-line bg-bg px-3 py-2">
              <dt className="text-muted">{preset.awayName}</dt>
              <dd className="mt-0.5 text-base font-bold text-danger">{series.awayWins}%</dd>
            </div>
            <div className="rounded-sm border border-line bg-bg px-3 py-2">
              <dt className="text-muted">
                {locale === "en" ? "Avg goals / match" : "Голов за матч"}
              </dt>
              <dd className="mt-0.5 text-base font-bold text-accent">{series.avgGoals}</dd>
            </div>
          </dl>
        )}
      </div>

      {/* 2D Stadium Pitch Replay */}
      <MatchPitchReplay
        key={matchSeed}
        matchId={matchSeed}
        home={{
          name: preset.homeName,
          primaryColor: preset.homePrimary,
          secondaryColor: preset.homeSecondary,
          logoUrl: null,
        }}
        away={{
          name: preset.awayName,
          primaryColor: preset.awayPrimary,
          secondaryColor: preset.awaySecondary,
          logoUrl: null,
        }}
        homeLineup={homeLineup}
        awayLineup={awayLineup}
        homeMentality={homeMentality}
        awayMentality={awayMentality}
        events={result.events}
        eventTexts={eventTexts}
        labels={{ ...mp.replay, minute: mp.minute }}
        activeMinute={jump}
        autoPlay
      />

      {/* Clickable chronicle */}
      <section aria-labelledby="demo-chronicle" className="flex flex-col gap-2">
        <h2 id="demo-chronicle" className="text-h3 font-semibold text-ink">
          {mp.chronicle}
        </h2>
        <ol className="flex flex-col gap-1.5">
          {result.events.map((event, index) => (
            <li key={index}>
              <button
                type="button"
                onClick={() => setJump((prev) => ({ minute: event.m, seq: (prev?.seq ?? 0) + 1 }))}
                className={cx(
                  "flex w-full cursor-pointer items-center gap-3 rounded-sm border px-3 py-1.5 text-left text-sm transition-colors hover:bg-surface-hover/60",
                  event.t === "goal"
                    ? "border-accent/60 bg-accent/10 font-semibold text-ink"
                    : event.t === "red_card"
                      ? "border-danger/50 bg-danger/10 text-danger"
                      : "border-line bg-surface text-ink",
                )}
              >
                <span className="w-10 shrink-0 text-xs font-semibold text-muted tabular-nums">
                  {mp.minute.replace("{m}", String(event.m))}
                </span>
                <span className="min-w-0 flex-1">{eventTexts[index]}</span>
              </button>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
