"use client";

import { useMemo, useState } from "react";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { cx } from "@/lib/cx";
import { formatDateTime } from "@/lib/local-time";
import type { Position } from "@/lib/manager/attributes";
import { formatMoney } from "@/lib/manager/money-format";
import type { Auctions, Lot } from "@/server/api/v1/schemas/manager-market";
import { BidDialog } from "./bid-dialog";
import { CancelLotButton } from "./cancel-lot-button";
import { useManager } from "./manager-provider";

type SortKey =
  "player" | "position" | "age" | "overall" | "startPrice" | "bestBid" | "bidCount" | "endsAt";
type Sort = { key: SortKey; dir: "asc" | "desc" };

const POSITION_ORDER: Record<Position, number> = { GK: 0, DEF: 1, MID: 2, FWD: 3 };
const POSITIONS: Position[] = ["GK", "DEF", "MID", "FWD"];

function compareValue(lot: Lot, key: SortKey): number | string {
  switch (key) {
    case "player":
      return `${lot.player.lastName} ${lot.player.firstName}`;
    case "position":
      return POSITION_ORDER[lot.player.position];
    case "age":
      return lot.player.age;
    case "overall":
      return lot.player.overall;
    case "startPrice":
      return lot.startPrice;
    case "bestBid":
      return lot.bestBid ?? -1;
    case "bidCount":
      return lot.bidCount;
    case "endsAt":
      return lot.endsAt;
  }
}

/**
 * Compact, sortable, position-filterable transfer market & auction table.
 * Pure client-side sorting/filtering over the already-loaded lots (no API changes).
 */
export function LotTable({
  lots,
  auctions,
  offsetMinutes,
  empty,
  showSeller = false,
}: {
  lots: Lot[];
  auctions: Auctions;
  offsetMinutes: number;
  empty: string;
  showSeller?: boolean;
}) {
  const { t, locale } = useManager();
  const lines = t.auction;
  const [posFilter, setPosFilter] = useState<Position | "ALL">("ALL");
  const [sort, setSort] = useState<Sort>({ key: "overall", dir: "desc" });

  const money = (n: number) => formatMoney(n, locale, t.money.format);

  const presentPositions = useMemo(() => {
    const set = new Set(lots.map((l) => l.player.position));
    return POSITIONS.filter((p) => set.has(p));
  }, [lots]);

  const uniformStep = useMemo(() => {
    if (lots.length === 0) return null;
    const first = lots[0]!.stepPercent;
    return lots.every((l) => l.stepPercent === first) ? first : null;
  }, [lots]);

  const rows = useMemo(() => {
    const filtered =
      posFilter === "ALL" ? lots : lots.filter((lot) => lot.player.position === posFilter);
    const sign = sort.dir === "asc" ? 1 : -1;
    return [...filtered].sort((a, b) => {
      const x = compareValue(a, sort.key);
      const y = compareValue(b, sort.key);
      const order =
        typeof x === "string" && typeof y === "string"
          ? x.localeCompare(y, locale)
          : Number(x) - Number(y);
      return sign * order;
    });
  }, [lots, posFilter, sort, locale]);

  if (lots.length === 0) return <p className="text-sm text-muted">{empty}</p>;

  function toggleSort(key: SortKey) {
    setSort((current) =>
      current.key === key
        ? { key, dir: current.dir === "asc" ? "desc" : "asc" }
        : { key, dir: key === "player" || key === "position" || key === "endsAt" ? "asc" : "desc" },
    );
  }

  function header(key: SortKey, label: string, className?: string) {
    const active = sort.key === key;
    return (
      <TH
        className={className}
        aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}
      >
        <button
          type="button"
          onClick={() => toggleSort(key)}
          className={cx(
            "inline-flex cursor-pointer items-center gap-1 hover:text-ink focus-visible:text-accent",
            active && "text-accent",
          )}
        >
          <span>{label}</span>
          <span aria-hidden="true" className="text-[10px]">
            {active ? (sort.dir === "asc" ? "▲" : "▼") : ""}
          </span>
        </button>
      </TH>
    );
  }

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {presentPositions.length > 1 ? (
          <div
            className="flex flex-wrap items-center gap-1"
            role="group"
            aria-label={t.columns.position}
          >
            <button
              type="button"
              onClick={() => setPosFilter("ALL")}
              aria-pressed={posFilter === "ALL"}
              className={cx(
                "h-7 cursor-pointer rounded-sm border px-2.5 text-xs font-medium transition-colors",
                posFilter === "ALL"
                  ? "border-accent bg-accent/10 text-accent"
                  : "border-line bg-surface text-muted hover:text-ink",
              )}
            >
              {locale === "en" ? "All" : "Все"} ({lots.length})
            </button>
            {presentPositions.map((pos) => (
              <button
                key={pos}
                type="button"
                onClick={() => setPosFilter(pos)}
                aria-pressed={posFilter === pos}
                className={cx(
                  "h-7 cursor-pointer rounded-sm border px-2.5 text-xs font-medium transition-colors",
                  posFilter === pos
                    ? "border-accent bg-accent/10 text-accent"
                    : "border-line bg-surface text-muted hover:text-ink",
                )}
              >
                {t.positionShort[pos]}
              </button>
            ))}
          </div>
        ) : (
          <span />
        )}
        {uniformStep !== null && (
          <p className="text-xs text-muted">{lines.step.replace("{n}", String(uniformStep))}</p>
        )}
      </div>

      <Table>
        <THead>
          <TR>
            {header("player", t.columns.player)}
            {header("position", t.columns.position)}
            {header("age", t.columns.age, "text-right")}
            {header("overall", t.columns.overall, "text-right")}
            {header("startPrice", lines.columns.start, "hidden text-right md:table-cell")}
            {header("bestBid", lines.columns.best, "text-right")}
            {header("bidCount", lines.columns.bids, "hidden text-right sm:table-cell")}
            {header("endsAt", lines.columns.ends, "hidden lg:table-cell")}
            <TH className="text-right">
              <span className="sr-only">{lines.bid}</span>
            </TH>
          </TR>
        </THead>
        <TBody>
          {rows.map((lot) => {
            const { player } = lot;
            const outbid = !lot.leading && lot.myBid !== null;
            const cannotBid =
              !auctions.open ||
              auctions.budget < 0 ||
              auctions.budget < lot.minBid ||
              lot.mine ||
              lot.leading;

            return (
              <TR key={lot.id} highlight={lot.leading}>
                <TD>
                  <div className="flex flex-col gap-0.5">
                    <span className="font-semibold text-ink">
                      {player.firstName} {player.lastName}
                    </span>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted">
                      {showSeller && !lot.pool && !lot.mine && <span>{lot.sellerName}</span>}
                      {lot.mine && <span>{lines.mine}</span>}
                      {uniformStep === null && (
                        <span>{lines.step.replace("{n}", String(lot.stepPercent))}</span>
                      )}
                      {lot.leading && (
                        <span className="font-medium text-success-ink">{lines.leading}</span>
                      )}
                      {outbid && (
                        <span className="font-medium text-danger">
                          {lines.outbid} ({money(lot.myBid ?? 0)})
                        </span>
                      )}
                      <span className="lg:hidden">
                        {formatDateTime(lot.endsAt, offsetMinutes, locale)}
                      </span>
                    </div>
                  </div>
                </TD>
                <TD title={t.positions[player.position]} className="text-muted">
                  {t.positionShort[player.position]}
                </TD>
                <TD className="text-right text-muted tabular-nums">{player.age}</TD>
                <TD className="text-right font-semibold text-accent tabular-nums">
                  {player.overall}
                </TD>
                <TD className="hidden whitespace-nowrap text-right text-muted tabular-nums md:table-cell">
                  {money(lot.startPrice)}
                </TD>
                <TD className="whitespace-nowrap text-right font-semibold text-ink tabular-nums">
                  {lot.bestBid === null ? (
                    <span className="font-normal text-muted">—</span>
                  ) : (
                    money(lot.bestBid)
                  )}
                </TD>
                <TD className="hidden text-right text-muted tabular-nums sm:table-cell">
                  {lot.bidCount}
                </TD>
                <TD className="hidden whitespace-nowrap text-xs text-muted tabular-nums lg:table-cell">
                  {formatDateTime(lot.endsAt, offsetMinutes, locale)}
                </TD>
                <TD className="text-right">
                  {lot.mine ? (
                    <CancelLotButton t={t} auctionId={lot.id} disabled={lot.bidCount > 0} />
                  ) : (
                    <BidDialog
                      t={t}
                      auctionId={lot.id}
                      playerName={`${player.firstName} ${player.lastName}`}
                      minBidText={money(lot.minBid)}
                      minBid={lot.minBid}
                      disabled={cannotBid}
                    />
                  )}
                </TD>
              </TR>
            );
          })}
        </TBody>
      </Table>
    </div>
  );
}
