import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import logo from "@/assets/logo.png";
import { Container } from "@/components/ui/container";
import { siteConfig } from "@/config/site";
import { MobileBottomNav } from "./mobile-bottom-nav";
import { NavLink, StaticNavLink } from "./nav-link";
import { SupportLink } from "./support-link";
import { UserMenu } from "./user-menu";
import { getMessages } from "@/i18n/server";

export function SiteHeader() {
  const t = getMessages();
  return (
    <>
      <header className="sticky top-0 z-40 border-b border-line bg-bg text-ink">
        <Container className="flex h-14 items-center gap-x-4">
          <Link
            href="/"
            aria-label={t.site.homeLink}
            className="mr-auto flex shrink-0 items-center gap-2.5 rounded-sm p-0.5 transition-opacity hover:opacity-90 lg:mr-5"
          >
            <Image
              src={logo}
              alt=""
              width={40}
              height={40}
              priority
              className="h-10 w-10 object-contain"
            />
          </Link>
          {/* Desktop navigation; mobile uses the compact bottom bar below. */}
          <nav aria-label={t.nav.label} className="hidden lg:mr-auto lg:block">
            {/* usePathname() needs Suspense on dynamic routes such as /u/[nickname]. */}
            <Suspense fallback={<NavList link={StaticNavLink} />}>
              <NavList link={NavLink} />
            </Suspense>
          </nav>
          <div className="flex items-center gap-2">
            <SupportLink />
            {/* The user is request-time data: keep it out of the static shell. */}
            <Suspense fallback={<span className="inline-block h-9 w-20" aria-hidden="true" />}>
              <UserMenu />
            </Suspense>
          </div>
        </Container>
      </header>
      <Suspense fallback={null}>
        <MobileBottomNav
          navLabel={t.nav.label}
          labels={{
            home: t.nav.home,
            predictions: t.nav.predictions,
            manager: t.nav.manager,
            chat: t.nav.chat,
          }}
        />
      </Suspense>
    </>
  );
}

function NavList({ link: Link }: { link: typeof NavLink }) {
  const t = getMessages();
  return (
    <ul className="flex w-max items-center gap-1">
      {siteConfig.nav.map((item) => (
        <li key={item.id} className="shrink-0">
          <Link
            href={item.href}
            prefetch={"prefetch" in item ? item.prefetch : undefined}
            also={"also" in item ? item.also : undefined}
          >
            {t.nav[item.id]}
          </Link>
        </li>
      ))}
    </ul>
  );
}
