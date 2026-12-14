import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { getLocale, getMessages } from "@/i18n/server";
import { formatMoney } from "@/lib/manager/money-format";
import { formatDateTime } from "@/lib/local-time";
import type { Finance } from "@/server/api/v1/schemas/manager";

/** The budget, what the squad costs and the ledger of the club. */
export function FinanceView({
  finance,
  offsetMinutes,
}: {
  finance: Finance;
  offsetMinutes: number;
}) {
  const t = getMessages().manager;
  const locale = getLocale();
  const money = (n: number) => formatMoney(n, locale, t.money.format);

  return (
    <div className="flex flex-col gap-5">
      <dl className="grid gap-px overflow-hidden rounded-md border border-line bg-line tabular-nums sm:grid-cols-3">
        <div className="bg-surface px-4 py-3">
          <dt className="text-xs font-medium text-muted">{t.money.budget}</dt>
          <dd
            className={`mt-0.5 text-2xl font-bold ${finance.budget < 0 ? "text-danger" : "text-accent"}`}
          >
            {money(finance.budget)}
          </dd>
        </div>
        <div className="bg-surface px-4 py-3">
          <dt className="text-xs font-medium text-muted">{t.finance.squadNominal}</dt>
          <dd className="mt-0.5 text-2xl font-bold text-ink">{money(finance.squadNominal)}</dd>
        </div>
        <div className="bg-surface px-4 py-3">
          <dt className="text-xs font-medium text-muted">{t.finance.wage}</dt>
          <dd className="mt-0.5 text-2xl font-bold text-ink">{money(finance.wagePerRound)}</dd>
        </div>
      </dl>

      {finance.budget < 0 && (
        <p
          role="alert"
          className="rounded-md border border-danger/50 bg-danger/10 px-4 py-3 text-sm text-danger"
        >
          {t.money.debt}
        </p>
      )}

      {finance.transactions.length === 0 ? (
        <p className="text-muted">{t.finance.empty}</p>
      ) : (
        <Table>
          <THead>
            <tr>
              <TH>{t.finance.columns.date}</TH>
              <TH>{t.finance.columns.reason}</TH>
              <TH className="text-right">{t.finance.columns.amount}</TH>
              <TH className="text-right">{t.finance.columns.balance}</TH>
            </tr>
          </THead>
          <TBody>
            {finance.transactions.map((row) => (
              <TR key={row.id}>
                <TD className="whitespace-nowrap text-muted">
                  {formatDateTime(row.createdAt, offsetMinutes, locale)}
                </TD>
                <TD>{t.finance.reasons[row.reason]}</TD>
                <TD className={`text-right ${row.amount < 0 ? "text-danger" : "text-success-ink"}`}>
                  {row.amount > 0 ? "+" : ""}
                  {money(row.amount)}
                </TD>
                <TD className="text-right text-muted">{money(row.balanceAfter)}</TD>
              </TR>
            ))}
          </TBody>
        </Table>
      )}
    </div>
  );
}
