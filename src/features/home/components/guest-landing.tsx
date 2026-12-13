import Link from "next/link";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { buttonClasses } from "@/components/ui/button";
import { ClubLogo } from "@/components/ui/club-logo";
import { Container } from "@/components/ui/container";
import {
  ArrowRightIcon,
  InstagramIcon,
  TelegramIcon,
  ThreadsIcon,
  TiktokIcon,
  YoutubeIcon,
} from "@/components/ui/icons";
import { Skeleton } from "@/components/ui/skeleton";
import { siteConfig, type SocialId } from "@/config/site";
import { formatDayMonth, formatTimeOfDay } from "@/lib/local-time";
import { points } from "@/lib/plural";
import { getHomeCached } from "@/server/services/home.cached";
import { FaqList } from "./faq-list";
import { composePredictionsPage } from "@/server/services/predictions";
import { getMessages, getLocale } from "@/i18n/server";

const LOGIN_HREF = "/login?next=%2Fpredictions";
const DEFAULT_POINTS = { exact: 3, outcome: 1 };

const socialIcons: Record<SocialId, (props: { className?: string }) => ReactNode> = {
  youtube: (p) => <YoutubeIcon {...p} />,
  telegram: (p) => <TelegramIcon {...p} />,
  instagram: (p) => <InstagramIcon {...p} />,
  tiktok: (p) => <TiktokIcon {...p} />,
  threads: (p) => <ThreadsIcon {...p} />,
};

/** The headline with one phrase in the accent colour; the text itself stays whole for readers and search. */
function Headline({ text, accent }: { text: string; accent: string }) {
  const at = text.indexOf(accent);
  if (at < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, at)}
      <span className="text-accent">{accent}</span>
      {text.slice(at + accent.length)}
    </>
  );
}

function Hero() {
  const m = getMessages();
  const t = m.landing;
  return (
    <section
      aria-labelledby="landing-title"
      className="flex flex-col items-start gap-4 border-b border-line pb-8 pt-4 sm:pb-10 sm:pt-6"
    >
      <h1
        id="landing-title"
        className="max-w-2xl text-[1.75rem] font-bold leading-tight tracking-tight text-ink sm:text-[2.25rem]"
      >
        <Headline text={m.home.headline} accent={m.home.headlineAccent} />
      </h1>
      <p className="max-w-xl text-sm text-muted sm:text-base">{t.lead}</p>
      <div className="flex flex-wrap items-center gap-3 pt-1">
        <Link
          href={LOGIN_HREF}
          data-umami-event="cta-click"
          data-umami-event-where="hero"
          className={buttonClasses("primary", "gap-2 px-5")}
        >
          <TelegramIcon className="h-4 w-4" />
          {t.cta}
          <ArrowRightIcon className="h-4 w-4" />
        </Link>
        <Link href="/predictions" className={buttonClasses("secondary", "px-4")}>
          {m.nav.predictions}
        </Link>
      </div>
    </section>
  );
}

/** The next tour matches (real data) as a compact sports fixture list. */
export async function UpcomingMatches() {
  const locale = getLocale();
  const m = getMessages();
  const t = m.landing;
  await connection();
  const { pub } = await getHomeCached();
  const { tour, matches, tournament } = composePredictionsPage(pub, {}, undefined, new Date());

  return (
    <section aria-labelledby="upcoming-title" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="upcoming-title" className="text-h2 font-semibold text-ink">
          {t.upcomingTitle}
        </h2>
        {tournament && tour && matches.length > 0 && (
          <p className="text-xs font-medium text-accent">
            {tournament.name} · {m.home.nextTour.replace("{n}", String(tour.number))}
          </p>
        )}
      </div>
      {!tournament || !tour || matches.length === 0 ? (
        <div className="rounded-md border border-line bg-surface p-5">
          <p className="text-sm font-semibold text-ink">{m.home.soonTitle}</p>
          <p className="mt-1 text-sm text-muted">{m.home.soonText}</p>
        </div>
      ) : (
        <div className="flex flex-col rounded-md border border-line bg-surface">
          <ul className="divide-y divide-line/70">
            {matches.slice(0, 4).map((match) => (
              <li
                key={match.id}
                className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 px-4 py-3 transition-colors hover:bg-surface-hover/50 sm:px-5"
              >
                <span className="flex min-w-0 items-center justify-end gap-2.5 text-right">
                  <span className="min-w-0 truncate text-sm font-medium text-ink sm:text-base">
                    {match.home.name}
                  </span>
                  <ClubLogo src={match.home.logoUrl} name={match.home.name} size={28} />
                </span>
                <span className="flex min-w-16 flex-col items-center text-center tabular-nums">
                  <span className="text-sm font-semibold text-accent sm:text-base">
                    {formatTimeOfDay(match.kickoffAt, undefined, locale)}
                  </span>
                  <time dateTime={match.kickoffAt} className="text-[11px] text-muted">
                    {formatDayMonth(match.kickoffAt, undefined, locale)}
                  </time>
                </span>
                <span className="flex min-w-0 items-center gap-2.5 text-left">
                  <ClubLogo src={match.away.logoUrl} name={match.away.name} size={28} />
                  <span className="min-w-0 truncate text-sm font-medium text-ink sm:text-base">
                    {match.away.name}
                  </span>
                </span>
              </li>
            ))}
          </ul>
          <div className="flex justify-end border-t border-line px-4 py-3 sm:px-5">
            <Link
              href={LOGIN_HREF}
              data-umami-event="cta-click"
              data-umami-event-where="matches"
              className={buttonClasses("primary", "w-full gap-2 sm:w-auto")}
            >
              {t.predict}
              <ArrowRightIcon className="h-4 w-4" />
            </Link>
          </div>
        </div>
      )}
    </section>
  );
}

function Community() {
  const m = getMessages();
  const t = m.landing;
  const links = siteConfig.social.filter((link) => link.url);
  return (
    <aside aria-labelledby="community-title" className="flex flex-col gap-3">
      <h2 id="community-title" className="text-h3 font-semibold text-ink">
        {t.communityTitle}
      </h2>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-1">
        {links.map((link) => (
          <li key={link.id}>
            <a
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-11 items-center gap-3 rounded-md border border-line bg-surface px-3.5 py-2 transition-colors duration-150 hover:border-muted/60 hover:bg-surface-hover"
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-sm bg-bg text-ink">
                {socialIcons[link.id]({ className: "h-4 w-4" })}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-ink">
                  {m.footer.social[link.id]}
                </span>
              </span>
              <span className="text-xs text-muted">{t.follow}</span>
              <span className="sr-only">{m.common.opensInNewTab}</span>
            </a>
          </li>
        ))}
      </ul>
    </aside>
  );
}

function Steps({ exact, outcome }: { exact: number; outcome: number }) {
  const locale = getLocale();
  const m = getMessages();
  const steps = [
    m.home.steps.one,
    m.home.steps.two,
    {
      ...m.home.steps.three,
      text: m.home.steps.three.text
        .replace("{exact}", points(exact, locale))
        .replace("{outcome}", points(outcome, locale)),
    },
  ];
  return (
    <ol className="grid gap-6 border-y border-line py-6 md:grid-cols-3">
      {steps.map((step, index) => (
        <li key={step.title} className="flex gap-3">
          <span
            aria-hidden="true"
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-sm bg-surface-hover text-xs font-semibold text-accent tabular-nums"
          >
            {index + 1}
          </span>
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-ink">{step.title}</h3>
            <p className="mt-1 text-sm text-muted">{step.text}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

export async function StepsWithPoints() {
  await connection();
  const { pub } = await getHomeCached();
  return (
    <Steps
      exact={pub.tournament?.pointsExact ?? DEFAULT_POINTS.exact}
      outcome={pub.tournament?.pointsOutcome ?? DEFAULT_POINTS.outcome}
    />
  );
}

function HowItWorks() {
  const m = getMessages();
  return (
    <section id="how" aria-labelledby="how-title" className="flex scroll-mt-16 flex-col gap-3">
      <h2 id="how-title" className="text-h2 font-semibold text-ink">
        {m.home.howTitle}
      </h2>
      <Suspense fallback={<Steps exact={DEFAULT_POINTS.exact} outcome={DEFAULT_POINTS.outcome} />}>
        <StepsWithPoints />
      </Suspense>
    </section>
  );
}

function Faq() {
  const t = getMessages().landing;
  return (
    <section
      aria-labelledby="faq-title"
      className="grid gap-6 border-t border-line pt-8 lg:grid-cols-[1fr_2fr] lg:gap-12"
    >
      <h2 id="faq-title" className="text-h2 font-semibold text-ink">
        {t.faqTitle}
      </h2>
      <FaqList items={t.faq} />
    </section>
  );
}

/** Compact partnership bar leading to the contacts section in the footer. */
export function AdSpace() {
  const t = getMessages().landing.ad;
  return (
    <section
      aria-labelledby="ad-title"
      className="flex flex-col justify-between gap-4 rounded-md border border-line bg-surface px-5 py-4 sm:flex-row sm:items-center"
    >
      <div className="min-w-0">
        <p className="text-xs font-medium text-muted">{t.eyebrow}</p>
        <h2 id="ad-title" className="mt-0.5 text-h3 font-semibold text-ink">
          {t.title}
        </h2>
        <p className="mt-1 max-w-2xl text-sm text-muted">{t.text}</p>
      </div>
      <a href="#contacts" className={buttonClasses("secondary", "shrink-0 gap-2")}>
        {t.button}
        <ArrowRightIcon className="h-4 w-4" />
      </a>
    </section>
  );
}

/** Landing for guests: clear purpose, next matches, how it works, videos, FAQ and partnership. */
export function GuestLanding({ videos }: { videos: ReactNode }) {
  return (
    <Container data-home-guest className="flex flex-col gap-10 py-6 sm:gap-12 sm:py-8 lg:py-10">
      <Hero />
      <div className="grid gap-8 lg:grid-cols-[1.7fr_1fr] lg:items-start">
        <Suspense fallback={<Skeleton className="h-64 w-full rounded-md" />}>
          <UpcomingMatches />
        </Suspense>
        <Community />
      </div>
      <HowItWorks />
      {videos}
      <Faq />
      <AdSpace />
    </Container>
  );
}
