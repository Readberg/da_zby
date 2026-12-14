"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/field";
import { ProgressBar } from "@/components/ui/progress-bar";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { ApiClientError, api } from "@/lib/api-client";
import { cx } from "@/lib/cx";
import { attributesOf, type Position } from "@/lib/manager/attributes";
import { groupFocus, recommendedFocus } from "@/lib/manager/training";
import type { PlayerSummary } from "@/server/api/v1/schemas/manager";
import { useManager } from "./manager-provider";
import { PlayerLink } from "./player-link";

const GROUPS: Position[] = ["GK", "DEF", "MID", "FWD"];

/**
 * What every player trains, in two steps: first the main training of each position (set for the
 * whole line at once), then optionally an individual override per player in a compact table.
 */
export function TrainingForm({
  players,
  locked,
  injuredNotes,
}: {
  players: PlayerSummary[];
  locked: boolean;
  injuredNotes: Record<string, string>;
}) {
  const { t } = useManager();
  const router = useRouter();
  const lines = t.trainingPage;

  const [primary, setPrimary] = useState<Record<Position, string>>(
    () =>
      Object.fromEntries(
        GROUPS.map((position) => [
          position,
          groupFocus(
            position,
            players.filter((p) => p.position === position).map((p) => p.trainingFocus),
          ),
        ]),
      ) as Record<Position, string>,
  );
  // A line where nobody trains yet starts with its main training (it is saved with the button).
  const [focus, setFocus] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      players.map((p) => {
        const line = players.filter((q) => q.position === p.position);
        const untouched = line.every((q) => !q.trainingFocus);
        return [p.id, untouched ? primary[p.position] : (p.trainingFocus ?? "")];
      }),
    ),
  );
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ text: string; failed: boolean } | null>(null);

  function setLine(position: Position, value: string) {
    setPrimary((current) => ({ ...current, [position]: value }));
    setFocus((current) => ({
      ...current,
      ...Object.fromEntries(
        players.filter((p) => p.position === position).map((p) => [p.id, value]),
      ),
    }));
    setMessage(null);
  }

  async function save() {
    if (saving || locked) return;
    setSaving(true);
    setMessage(null);
    try {
      await api("/manager/training", {
        method: "PUT",
        json: { plans: players.map((p) => ({ playerId: p.id, focus: focus[p.id] || null })) },
      });
      setMessage({ text: lines.savedOk, failed: false });
      router.refresh();
    } catch (cause) {
      const code = cause instanceof ApiClientError ? cause.problem.code : null;
      setMessage({
        text: code === "manager.training_locked" ? lines.errors.locked : lines.errors.generic,
        failed: true,
      });
    } finally {
      setSaving(false);
    }
  }

  const label = (key: string, position: Position) =>
    `${t.attributes[key as keyof typeof t.attributes] ?? key}${key === recommendedFocus(position) ? ` · ${lines.recommended}` : ""}`;

  return (
    <div className="flex flex-col gap-6">
      {locked && (
        <p className="rounded-md border border-line bg-surface px-4 py-2.5 text-sm text-muted">
          {lines.locked}
        </p>
      )}

      {GROUPS.map((position) => {
        const line = players.filter((p) => p.position === position);
        if (line.length === 0) return null;
        return (
          <section
            key={position}
            aria-labelledby={`train-${position}`}
            className="flex flex-col gap-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-baseline gap-2">
                <h3 id={`train-${position}`} className="text-h3 font-semibold text-ink">
                  {t.positionPlural[position]}
                </h3>
                <span className="text-xs text-muted tabular-nums">({line.length})</span>
              </div>
              <label className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-medium text-muted">{lines.primary}</span>
                <Select
                  value={primary[position]}
                  disabled={locked}
                  onChange={(event) => setLine(position, event.target.value)}
                  className="min-h-8 w-52 px-2.5 py-1 text-xs sm:w-64"
                >
                  <option value="">{lines.rest}</option>
                  {attributesOf(position).map((key) => (
                    <option key={key} value={key}>
                      {label(key, position)}
                    </option>
                  ))}
                </Select>
              </label>
            </div>

            <Table>
              <THead>
                <TR>
                  <TH>{lines.columns.player}</TH>
                  <TH className="w-20 text-right">{t.columns.overall}</TH>
                  <TH className="w-32 text-right">{lines.columns.fitness}</TH>
                  <TH className="w-56 sm:w-64">{lines.columns.focus}</TH>
                </TR>
              </THead>
              <TBody>
                {line.map((player) => {
                  const own = focus[player.id] ?? "";
                  const individual = own !== primary[position];
                  const lowFitness = player.fitness < 40;
                  return (
                    <TR key={player.id} className={individual ? "bg-accent/[0.04]" : undefined}>
                      <TD>
                        <div className="flex flex-col gap-0.5">
                          <div className="flex flex-wrap items-center gap-x-2">
                            <PlayerLink
                              id={player.id}
                              name={`${player.firstName} ${player.lastName}`}
                              className="text-sm font-medium"
                            >
                              {player.firstName} {player.lastName}
                            </PlayerLink>
                            {individual && (
                              <span className="rounded-sm border border-accent/40 bg-accent/10 px-1.5 py-0.5 text-[10px] font-medium text-accent">
                                {lines.individualMark}
                              </span>
                            )}
                          </div>
                          {injuredNotes[player.id] && (
                            <span className="text-xs text-danger">{injuredNotes[player.id]}</span>
                          )}
                        </div>
                      </TD>
                      <TD className="text-right font-semibold text-ink tabular-nums">
                        {player.overall}
                      </TD>
                      <TD>
                        <div className="flex items-center justify-end gap-2 tabular-nums">
                          <ProgressBar
                            label={`${lines.columns.fitness}: ${player.lastName}`}
                            value={player.fitness}
                            compact
                            className="hidden sm:block"
                          />
                          <span
                            className={cx(
                              "w-8 text-right text-xs font-semibold",
                              lowFitness
                                ? "text-danger"
                                : player.fitness >= 75
                                  ? "text-success-ink"
                                  : "text-ink",
                            )}
                          >
                            {player.fitness}
                          </span>
                        </div>
                      </TD>
                      <TD>
                        <Select
                          aria-label={`${lines.individual}: ${player.firstName} ${player.lastName}`}
                          value={own}
                          disabled={locked}
                          onChange={(event) => {
                            setFocus((current) => ({
                              ...current,
                              [player.id]: event.target.value,
                            }));
                            setMessage(null);
                          }}
                          className={cx(
                            "min-h-8 w-full px-2 py-1 text-xs",
                            individual && "border-accent/60",
                          )}
                        >
                          <option value="">{lines.rest}</option>
                          {attributesOf(position).map((key) => (
                            <option key={key} value={key}>
                              {t.attributes[key]}
                            </option>
                          ))}
                        </Select>
                      </TD>
                    </TR>
                  );
                })}
              </TBody>
            </Table>
          </section>
        );
      })}

      <div className="flex flex-wrap items-center gap-3 border-t border-line pt-4">
        <Button onClick={save} loading={saving} disabled={locked}>
          {saving ? lines.saving : lines.save}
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
    </div>
  );
}
