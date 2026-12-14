import { getLocale, getMessages } from "@/i18n/server";
import { formatMoney } from "@/lib/manager/money-format";
import type { Auctions, Lot } from "@/server/api/v1/schemas/manager-market";
import { LotTable } from "./lot-table";

/** The lots as a compact sortable comparison table; used by auction and free-agent market. */
export function LotList({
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
  return (
    <LotTable
      lots={lots}
      auctions={auctions}
      offsetMinutes={offsetMinutes}
      empty={empty}
      showSeller={showSeller}
    />
  );
}

/** The auction of the league: all lots, my lots, my bids. */
export function AuctionView({
  auctions,
  offsetMinutes,
}: {
  auctions: Auctions;
  offsetMinutes: number;
}) {
  const t = getMessages().manager;
  const lines = t.auction;
  const locale = getLocale();
  const money = (n: number) => formatMoney(n, locale, t.money.format);
  const others = auctions.lots.filter((lot) => !lot.mine && !lot.pool);
  const mine = auctions.lots.filter((lot) => lot.mine);
  const bids = auctions.lots.filter((lot) => lot.myBid !== null);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 rounded-md border border-line bg-surface px-4 py-2.5 text-sm tabular-nums">
        <div className="flex flex-wrap gap-x-6 gap-y-1 text-muted">
          <span>
            {t.market.budget}:{" "}
            <strong className={auctions.budget < 0 ? "text-danger" : "text-ink"}>
              {money(auctions.budget)}
            </strong>
          </span>
          <span>
            {t.market.squad
              .replace("{n}", String(auctions.squadSize))
              .replace("{max}", String(auctions.squadMax))}
          </span>
        </div>
        <p className="text-xs text-muted">{lines.settleNote}</p>
      </div>

      {!auctions.open && (
        <p
          role="status"
          className="rounded-md border border-line bg-surface px-4 py-3 text-sm text-muted"
        >
          {lines.errors.closed}
        </p>
      )}
      {auctions.budget < 0 && <p className="text-sm text-danger">{t.money.debt}</p>}

      {auctions.lots.length === 0 && <p className="text-sm text-muted">{lines.empty}</p>}

      {others.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-h3 font-semibold text-ink">{lines.sections.all}</h2>
          <LotList
            lots={others}
            auctions={auctions}
            offsetMinutes={offsetMinutes}
            empty={lines.empty}
            showSeller
          />
        </section>
      )}
      <section className="flex flex-col gap-3">
        <h2 className="text-h3 font-semibold text-ink">{lines.sections.bids}</h2>
        <LotList
          lots={bids}
          auctions={auctions}
          offsetMinutes={offsetMinutes}
          empty={lines.emptyBids}
          showSeller
        />
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="text-h3 font-semibold text-ink">{lines.sections.mine}</h2>
        <LotList
          lots={mine}
          auctions={auctions}
          offsetMinutes={offsetMinutes}
          empty={lines.emptyMine}
        />
      </section>
    </div>
  );
}
