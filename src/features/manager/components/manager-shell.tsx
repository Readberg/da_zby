import { Container } from "@/components/ui/container";
import { getMessages } from "@/i18n/server";
import { HelpHint } from "./help-hint";
import { ManagerTabs } from "./manager-tabs";

/**
 * The frame of every page of the football manager: the title (the explanation of the page is a
 * hint in a small circle next to it) and the tabs between its pages.
 */
export function ManagerShell({
  title,
  lead,
  faq,
  children,
}: {
  title: string;
  /** The explanation of the page; shown in a hint, not in the page. */
  lead?: string;
  /** The section of the FAQ the hint links to. */
  faq?: string;
  children: React.ReactNode;
}) {
  const t = getMessages().manager;
  return (
    <Container wide className="py-5 sm:py-6">
      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-[12.5rem_minmax(0,1fr)] lg:items-start lg:gap-8">
        <aside className="min-w-0 lg:sticky lg:top-20">
          <p className="mb-2 hidden px-3 text-xs font-semibold uppercase tracking-wider text-muted lg:block">
            {t.title}
          </p>
          <ManagerTabs
            label={t.title}
            tabs={[
              { href: "/manager", label: t.hub.club },
              { href: "/manager/lineup", label: t.hub.lineup },
              { href: "/manager/training", label: t.hub.training },
              { href: "/manager/matches", label: t.hub.matches },
              { href: "/manager/table", label: t.hub.table },
              { href: "/manager/finance", label: t.hub.finance },
              { href: "/manager/market", label: t.hub.market },
              { href: "/manager/simulator", label: t.hub.simulator },
              { href: "/manager/faq", label: t.hub.faq },
            ]}
          />
        </aside>
        <div className="flex min-w-0 flex-col gap-5">
          <div className="flex items-center gap-2.5 border-b border-line pb-3">
            <h1 className="text-h1 font-bold text-ink">{title}</h1>
            {lead && <HelpHint faq={faq}>{lead}</HelpHint>}
          </div>
          {children}
        </div>
      </div>
    </Container>
  );
}
