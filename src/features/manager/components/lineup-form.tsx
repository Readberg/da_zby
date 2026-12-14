"use client";

import { useRouter } from "next/navigation";
import { useState, type PointerEvent } from "react";
import { Button } from "@/components/ui/button";
import { Label, Select } from "@/components/ui/field";
import { ApiClientError, api } from "@/lib/api-client";
import { cx } from "@/lib/cx";
import type { Position } from "@/lib/manager/attributes";
import {
  FORMATION_GROUPS,
  MENTALITIES,
  type Formation,
  type Mentality,
} from "@/lib/manager/formations";
import {
  assign,
  benchOf,
  lineupIds,
  pitchSlots,
  place,
  reshape,
  slotOf,
  type Assignment,
  type PitchPlayer,
} from "@/lib/manager/pitch";
import type { LineupView, PlayerSummary } from "@/server/api/v1/schemas/manager";
import { isInjuredNow } from "../injuries";
import { Countdown } from "./countdown";
import { HelpHint } from "./help-hint";
import { useManager } from "./manager-provider";
import { PlayerLink } from "./player-link";
import { usePlayerDrag, type DropTarget } from "./use-player-drag";

const GROUPS: Position[] = ["GK", "DEF", "MID", "FWD"];

type KitColors = { primary: string; secondary: string };

function PitchMarker({
  player,
  summary,
  selected,
  dragging,
  disabled,
  validTarget,
  invalidTarget,
  kitColors,
  onSelect,
  onPointerDown,
  onPointerMove,
  onPointerUp,
}: {
  player: PitchPlayer;
  summary: PlayerSummary;
  selected: boolean;
  dragging: boolean;
  disabled: boolean;
  validTarget: boolean;
  invalidTarget: boolean;
  kitColors?: KitColors;
  onSelect: () => void;
  onPointerDown: (event: PointerEvent<HTMLButtonElement>) => void;
  onPointerMove: (event: PointerEvent<HTMLButtonElement>) => void;
  onPointerUp: (event: PointerEvent<HTMLButtonElement>) => void;
}) {
  const { t } = useManager();
  const isGk = summary.position === "GK";
  return (
    <div
      data-chip-player={player.id}
      className={cx(
        "flex w-[4.5rem] flex-col items-center gap-0.5 sm:w-20",
        dragging && "opacity-30",
        invalidTarget && "opacity-45",
      )}
    >
      <button
        type="button"
        aria-pressed={selected}
        aria-label={`${summary.firstName} ${summary.lastName}, ${t.positions[summary.position]}, ${player.real.toFixed(1)}`}
        disabled={disabled && !selected}
        onClick={onSelect}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        style={{
          touchAction: disabled ? "auto" : "none",
          borderColor: selected
            ? undefined
            : player.injured
              ? undefined
              : kitColors && !isGk
                ? kitColors.primary
                : undefined,
        }}
        className={cx(
          "flex h-10 w-10 select-none items-center justify-center rounded-full border-2 bg-bg/95 text-sm font-bold text-ink tabular-nums transition-colors sm:h-11 sm:w-11",
          selected
            ? "border-accent bg-accent text-black ring-2 ring-accent/40"
            : validTarget
              ? "border-accent text-accent ring-2 ring-accent/35"
              : "border-ink/40 hover:border-accent",
          player.injured && "border-danger text-danger",
          disabled ? "cursor-default" : "cursor-grab active:cursor-grabbing",
        )}
      >
        {player.real.toFixed(0)}
      </button>
      <PlayerLink
        id={summary.id}
        name={`${summary.firstName} ${summary.lastName}`}
        className="max-w-full truncate rounded-sm bg-bg/85 px-1.5 py-0.5 text-center text-[11px] font-medium leading-tight text-ink"
      >
        {summary.lastName}
      </PlayerLink>
    </div>
  );
}

function BenchRow({
  player,
  summary,
  selected,
  dragging,
  disabled,
  validTarget,
  invalidTarget,
  injuredNote,
  onSelect,
  onPointerDown,
  onPointerMove,
  onPointerUp,
}: {
  player: PitchPlayer;
  summary: PlayerSummary;
  selected: boolean;
  dragging: boolean;
  disabled: boolean;
  validTarget: boolean;
  invalidTarget: boolean;
  injuredNote?: string;
  onSelect: () => void;
  onPointerDown: (event: PointerEvent<HTMLButtonElement>) => void;
  onPointerMove: (event: PointerEvent<HTMLButtonElement>) => void;
  onPointerUp: (event: PointerEvent<HTMLButtonElement>) => void;
}) {
  const { t } = useManager();
  return (
    <div
      data-chip-player={player.id}
      className={cx(
        "flex items-center gap-2.5 rounded-sm border px-2.5 py-1.5 transition-colors",
        selected
          ? "border-accent bg-accent/10"
          : validTarget
            ? "border-accent/60 bg-accent/5"
            : "border-line/70 bg-surface hover:bg-surface-hover/60",
        dragging && "opacity-30",
        invalidTarget && "opacity-45",
      )}
    >
      <button
        type="button"
        aria-pressed={selected}
        aria-label={`${summary.firstName} ${summary.lastName}, ${t.positions[summary.position]}, ${player.real.toFixed(1)}`}
        disabled={disabled && !selected}
        onClick={onSelect}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        style={{ touchAction: disabled ? "auto" : "none" }}
        className={cx(
          "flex h-8 w-8 shrink-0 select-none items-center justify-center rounded-full border text-xs font-bold tabular-nums transition-colors",
          selected
            ? "border-accent bg-accent text-black"
            : player.injured
              ? "border-danger bg-bg text-danger"
              : "border-line bg-bg text-ink hover:border-accent",
          disabled ? "cursor-default" : "cursor-grab active:cursor-grabbing",
        )}
      >
        {player.real.toFixed(0)}
      </button>
      <div className="min-w-0 flex-1">
        <PlayerLink
          id={summary.id}
          name={`${summary.firstName} ${summary.lastName}`}
          className="block truncate text-sm font-medium"
        >
          {summary.firstName} {summary.lastName}
        </PlayerLink>
        {player.injured && injuredNote && (
          <p className="truncate text-[11px] text-danger">{injuredNote}</p>
        )}
      </div>
      <span
        className={cx(
          "shrink-0 text-xs tabular-nums",
          summary.fitness < 40 ? "font-semibold text-danger" : "text-muted",
        )}
        title={t.condition.fitness}
      >
        {summary.fitness}%
      </span>
    </div>
  );
}

/**
 * The lineup on a pitch: the eleven stand where the formation puts them, the others wait on the
 * bench. A player is moved by dragging him (mouse or finger) onto another player of the same
 * position, or by choosing him and then the one he replaces; the keyboard works the same way.
 */
export function LineupForm({
  players,
  lineup,
  until,
  lockText = null,
  injuredNotes = {},
  kitColors,
}: {
  players: PlayerSummary[];
  lineup: LineupView;
  until: string | null;
  /** When the lineup stops being accepted, already formatted for the user. */
  lockText?: string | null;
  injuredNotes?: Record<string, string>;
  kitColors?: KitColors;
}) {
  const { t } = useManager();
  const router = useRouter();
  const lines = t.lineupPage;

  const pitchPlayers: PitchPlayer[] = players.map((p) => ({
    id: p.id,
    position: p.position,
    real: p.real,
    injured: isInjuredNow(p.injuredUntil),
  }));
  const summaries = new Map(players.map((p) => [p.id, p]));
  const playerOf = new Map(pitchPlayers.map((p) => [p.id, p]));

  const [formation, setFormation] = useState<Formation>(lineup.formation);
  const [mentality, setMentality] = useState<Mentality>(lineup.mentality);
  const [assignment, setAssignment] = useState<Assignment>(() =>
    assign(lineup.formation, lineup.playerIds, pitchPlayers),
  );
  const [selected, setSelected] = useState<string | null>(null);
  const [locked, setLocked] = useState(lineup.locked);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(lineup.saved);
  const [message, setMessage] = useState<{ text: string; failed: boolean } | null>(null);

  const { drag, onPointerDown, onPointerMove, onPointerUp, consumeClick } = usePlayerDrag({
    disabled: (id) => locked || Boolean(playerOf.get(id)?.injured),
    onStart: () => setSelected(null),
    onDrop: drop,
  });

  const slots = pitchSlots(formation);
  const bench = benchOf(assignment, pitchPlayers);
  const active = drag?.id ?? selected;
  const activePosition = active ? playerOf.get(active)?.position : undefined;
  const complete = lineupIds(formation, assignment).length === 11;

  function move(slotId: string, playerId: string) {
    const next = place(formation, assignment, pitchPlayers, slotId, playerId);
    if (next) {
      setAssignment(next);
      setMessage(null);
    }
    return Boolean(next);
  }

  /** A click on a player: select him, or, when somebody is selected, put the selected one in his place. */
  function choose(playerId: string) {
    if (locked) return;
    if (consumeClick()) return;
    if (!selected || selected === playerId) {
      setSelected(selected === playerId ? null : playerId);
      return;
    }
    const target = playerOf.get(playerId);
    const chosen = playerOf.get(selected);
    if (!target || !chosen || target.position !== chosen.position) {
      setSelected(playerId);
      return;
    }
    // Whoever of the two stands on the pitch gives his place to the other.
    const slot = slotOf(assignment, playerId);
    if (slot) move(slot, selected);
    else {
      const own = slotOf(assignment, selected);
      if (own) move(own, playerId);
    }
    setSelected(null);
  }

  function drop(id: string, target: DropTarget) {
    if (target.slot) {
      move(target.slot, id);
    } else if (target.player && target.player !== id) {
      // Dropped on a player of the bench: he takes the place of the dragged one.
      const own = slotOf(assignment, id);
      if (own) move(own, target.player);
    }
  }

  function changeFormation(next: Formation) {
    setAssignment(reshape(next, assignment, pitchPlayers, formation));
    setFormation(next);
    setSelected(null);
    setMessage(null);
  }

  async function save() {
    if (!complete || saving || locked) return;
    setSaving(true);
    setMessage(null);
    try {
      await api("/manager/lineup", {
        method: "PUT",
        json: { formation, mentality, playerIds: lineupIds(formation, assignment) },
      });
      setSaved(true);
      setMessage({
        text: lockText
          ? `${lines.savedOk} ${lines.closesAt.replace("{date}", lockText)}`
          : lines.savedOk,
        failed: false,
      });
      router.refresh();
    } catch (cause) {
      const code = cause instanceof ApiClientError ? cause.problem.code : null;
      setMessage({
        text:
          code === "manager.lineup_locked"
            ? lines.errors.locked
            : code === "api.validation_failed"
              ? lines.errors.fit
              : lines.errors.generic,
        failed: true,
      });
      if (code === "manager.lineup_locked") setLocked(true);
    } finally {
      setSaving(false);
    }
  }

  const dragged = drag ? summaries.get(drag.id) : null;
  const activeSummary = active ? summaries.get(active) : null;

  return (
    <div className="flex flex-col gap-5">
      {/* Status & deadline bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-line bg-surface px-4 py-2.5 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={cx(
              "inline-flex items-center rounded-sm border px-2 py-0.5 text-xs font-medium",
              locked
                ? "border-line bg-surface-alt text-muted"
                : saved
                  ? "border-success/40 bg-success/15 text-success-ink"
                  : "border-accent/40 bg-accent/10 text-accent",
            )}
          >
            {locked ? lines.locked : saved ? lines.chosen : lines.auto}
          </span>
          <HelpHint faq="matches">{t.board.hint}</HelpHint>
        </div>
        {!locked && lineup.lockAt && (
          <p className="text-xs text-muted tabular-nums">
            {lines.lockIn}{" "}
            <Countdown
              to={lineup.lockAt}
              onElapsed={() => setLocked(true)}
              className="font-semibold text-ink"
            />
            {until && ` · ${lines.until.replace("{date}", until)}`}
          </p>
        )}
      </div>

      {/* Formation & mentality toolbar */}
      <div className="grid gap-3 sm:max-w-xl sm:grid-cols-2">
        <div className="flex flex-col gap-1">
          <Label htmlFor="lineup-formation">{lines.formation}</Label>
          <Select
            id="lineup-formation"
            value={formation}
            disabled={locked}
            onChange={(event) => changeFormation(event.target.value as Formation)}
            className="min-h-9"
          >
            {FORMATION_GROUPS.map((group) => (
              <optgroup
                key={group.defenders}
                label={lines.formationGroup.replace("{n}", String(group.defenders))}
              >
                {group.formations.map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </optgroup>
            ))}
          </Select>
        </div>
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-1.5">
            <Label htmlFor="lineup-mentality">{lines.mentality}</Label>
            <HelpHint faq="matches">{lines.mentalityHint}</HelpHint>
          </div>
          <Select
            id="lineup-mentality"
            value={mentality}
            disabled={locked}
            onChange={(event) => {
              setMentality(event.target.value as Mentality);
              setMessage(null);
            }}
            className="min-h-9"
          >
            {MENTALITIES.map((value) => (
              <option key={value} value={value}>
                {lines.mentalities[value]}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {/* Tactical pitch + compact bench side-by-side */}
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,28rem)_1fr]">
        <div
          role="group"
          aria-label={t.board.pitch}
          className="relative mx-auto aspect-[3/4] w-full max-w-md overflow-hidden rounded-md border border-pitch-border bg-pitch"
        >
          <svg
            viewBox="0 0 100 133"
            preserveAspectRatio="none"
            aria-hidden="true"
            className="absolute inset-0 h-full w-full text-pitch-line"
          >
            <g fill="none" stroke="currentColor" strokeWidth="0.65">
              <rect x="4" y="4" width="92" height="125" />
              <line x1="4" y1="66.5" x2="96" y2="66.5" />
              <circle cx="50" cy="66.5" r="11" />
              <circle cx="50" cy="66.5" r="0.8" fill="currentColor" />
              <rect x="24" y="4" width="52" height="18" />
              <rect x="24" y="111" width="52" height="18" />
              <rect x="37" y="4" width="26" height="6.5" />
              <rect x="37" y="122.5" width="26" height="6.5" />
              <circle cx="50" cy="15.5" r="0.6" fill="currentColor" />
              <circle cx="50" cy="117.5" r="0.6" fill="currentColor" />
            </g>
          </svg>
          {slots.map((slot) => {
            const playerId = assignment[slot.id];
            const player = playerId ? playerOf.get(playerId) : undefined;
            const summary = playerId ? summaries.get(playerId) : undefined;
            const validTarget =
              Boolean(activePosition) && activePosition === slot.position && active !== playerId;
            const invalidTarget =
              Boolean(activePosition) && activePosition !== slot.position && active !== playerId;

            return (
              <div
                key={slot.id}
                data-slot={slot.id}
                style={{ left: `${slot.x}%`, top: `${slot.y}%` }}
                className={cx(
                  "absolute flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-md p-1 transition-colors",
                  validTarget && "bg-accent/15 ring-1 ring-accent/70",
                )}
              >
                {player && summary && (
                  <PitchMarker
                    player={player}
                    summary={summary}
                    selected={selected === player.id}
                    dragging={drag?.id === player.id}
                    disabled={locked || Boolean(player.injured)}
                    validTarget={validTarget}
                    invalidTarget={invalidTarget}
                    kitColors={kitColors}
                    onSelect={() => choose(player.id)}
                    onPointerDown={(event) => onPointerDown(event, player.id)}
                    onPointerMove={onPointerMove}
                    onPointerUp={onPointerUp}
                  />
                )}
              </div>
            );
          })}
        </div>

        <div className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-h3 font-semibold text-ink">{t.board.bench}</h3>
            {activeSummary && (
              <span className="text-xs text-accent">
                {activeSummary.lastName} ({t.positionShort[activeSummary.position]})
              </span>
            )}
          </div>
          {GROUPS.map((position) => {
            const group = bench.filter((p) => p.position === position);
            if (group.length === 0) return null;
            return (
              <section
                key={position}
                aria-label={t.positions[position]}
                className="flex flex-col gap-1.5"
              >
                <p className="text-xs font-medium text-muted">{t.positionPlural[position]}</p>
                <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                  {group.map((player) => {
                    const summary = summaries.get(player.id)!;
                    const validTarget =
                      Boolean(activePosition) &&
                      activePosition === player.position &&
                      active !== player.id &&
                      !player.injured;
                    const invalidTarget =
                      Boolean(activePosition) &&
                      activePosition !== player.position &&
                      active !== player.id;
                    return (
                      <BenchRow
                        key={player.id}
                        player={player}
                        summary={summary}
                        selected={selected === player.id}
                        dragging={drag?.id === player.id}
                        disabled={locked || Boolean(player.injured)}
                        validTarget={validTarget}
                        invalidTarget={invalidTarget}
                        injuredNote={injuredNotes[player.id]}
                        onSelect={() => choose(player.id)}
                        onPointerDown={(event) => onPointerDown(event, player.id)}
                        onPointerMove={onPointerMove}
                        onPointerUp={onPointerUp}
                      />
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      </div>

      {drag && dragged && (
        <div
          aria-hidden="true"
          style={{ left: drag.x, top: drag.y }}
          className="pointer-events-none fixed z-50 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1"
        >
          <span className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-accent bg-bg text-base font-bold text-accent tabular-nums shadow-xl">
            {dragged.real.toFixed(0)}
          </span>
          <span className="rounded-sm bg-bg/95 px-1.5 py-0.5 text-xs font-medium text-ink">
            {dragged.lastName}
          </span>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3 border-t border-line pt-4">
        <Button onClick={save} loading={saving} disabled={!complete || locked}>
          {saving ? lines.saving : saved ? lines.sendOther : lines.save}
        </Button>
        {selected && (
          <button
            type="button"
            onClick={() => setSelected(null)}
            className="text-sm text-muted hover:text-ink"
          >
            {t.board.cancel}
          </button>
        )}
        {message && (
          <p
            role={message.failed ? "alert" : "status"}
            className={message.failed ? "text-sm text-danger" : "text-sm text-success-ink"}
          >
            {message.text}
          </p>
        )}
      </div>
    </div>
  );
}
