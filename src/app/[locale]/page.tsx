import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { Container } from "@/components/ui/container";
import { Loader } from "@/components/ui/loader";
import { Skeleton } from "@/components/ui/skeleton";
import { AdSpace, GuestLanding } from "@/features/home/components/guest-landing";
import { GuestSlot, SessionKnown } from "@/features/home/components/home-fallback";
import { MemberSummary } from "@/features/home/components/member-hub";
import { NextTour } from "@/features/home/components/next-tour";
import { Leaders } from "@/features/home/components/leaders";
import { LatestVideos, LatestVideosSkeleton } from "@/features/videos/components/latest-videos";
import { getCurrentUser, type CurrentUser } from "@/server/services/current-user";
import { siteOpenGraph } from "@/lib/open-graph";
import { videosService } from "@/server/services/videos.server";
import { getMessages, initLocale } from "@/i18n/server";

/** The home page is the one address that is the site itself: it names itself as canonical. */
export async function generateMetadata({ params }: PageProps<"/[locale]">): Promise<Metadata> {
  const locale = await initLocale(params);
  return { alternates: { canonical: "/" }, openGraph: siteOpenGraph(locale, getMessages(), "/") };
}

async function loadVideos(limit: number) {
  // Videos are request-time data (the service checks its cache age with the clock):
  // tell Cache Components so the static shell is not prerendered with them.
  await connection();
  return videosService.getLatestVideos(limit);
}

function Videos() {
  const t = getMessages();
  return (
    <section aria-labelledby="videos-title" className="flex flex-col gap-4">
      <h2 id="videos-title" className="text-h2 font-semibold text-ink">
        {t.home.videosTitle}
      </h2>
      <Suspense fallback={<LatestVideosSkeleton />}>
        <LatestVideos loadVideos={loadVideos} />
      </Suspense>
    </section>
  );
}

/** Signed-in visitors: personal football hub with rating, club status, next tour, leaders, videos, and partnership. */
function MemberHome({ user }: { user: CurrentUser }) {
  const t = getMessages();
  return (
    <Container className="flex flex-col gap-8 py-6 sm:gap-10 sm:py-8">
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-h1 font-bold text-ink">
          {user.nickname ? `${t.home.hubTitle} · ${user.nickname}` : t.home.hubTitle}
        </h1>
      </header>

      <Suspense
        fallback={
          <div className="grid gap-4 md:grid-cols-2">
            <Skeleton className="h-28 w-full rounded-md" />
            <Skeleton className="h-28 w-full rounded-md" />
          </div>
        }
      >
        <MemberSummary user={user} />
      </Suspense>

      <div className="grid gap-6 lg:grid-cols-[1.65fr_1fr] lg:items-start">
        <section aria-labelledby="next-tour-title" className="flex flex-col gap-3">
          <h2 id="next-tour-title" className="text-h3 font-semibold text-ink">
            {t.home.memberTitle}
          </h2>
          <Suspense fallback={<Skeleton className="h-56 w-full rounded-md" />}>
            <NextTour showAction />
          </Suspense>
        </section>
        <Leaders />
      </div>

      <Videos />
      <AdSpace />
    </Container>
  );
}

/** Reports the session to the landing and, for a signed-in visitor, adds the member home. */
async function MemberSwitch() {
  const user = await getCurrentUser();
  if (!user) return <SessionKnown member={false} />;
  return (
    <>
      <SessionKnown member />
      <MemberHome user={user} />
    </>
  );
}

/**
 * Guests get the landing (it is the static shell, sent once, so search engines and link previews
 * see it); signed-in visitors get the member home once the session is known (DAZBY-125).
 */
export default async function Home(props: PageProps<"/[locale]">) {
  await initLocale(props.params);
  return (
    <div className="flex flex-1 flex-col">
      <GuestSlot
        guest={<GuestLanding videos={<Videos />} />}
        loader={<Loader className="m-8 min-h-96 flex-1" showLabel />}
      />
      <Suspense fallback={null}>
        <MemberSwitch />
      </Suspense>
    </div>
  );
}
