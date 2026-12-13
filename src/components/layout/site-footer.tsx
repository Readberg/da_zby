import Image from "next/image";
import type { ReactNode } from "react";
import logo from "@/assets/logo.png";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { Container } from "@/components/ui/container";
import {
  InstagramIcon,
  TelegramIcon,
  ThreadsIcon,
  TiktokIcon,
  YoutubeIcon,
} from "@/components/ui/icons";
import { siteConfig, type SocialId } from "@/config/site";
import { getMessages } from "@/i18n/server";

const socialIcons: Record<SocialId, ReactNode> = {
  youtube: <YoutubeIcon className="h-4 w-4" />,
  telegram: <TelegramIcon className="h-4 w-4" />,
  instagram: <InstagramIcon className="h-4 w-4" />,
  tiktok: <TiktokIcon className="h-4 w-4" />,
  threads: <ThreadsIcon className="h-4 w-4" />,
};

const contactClass =
  "inline-flex min-h-9 w-fit items-center gap-2.5 text-sm text-muted transition-colors duration-150 hover:text-ink";

export function SiteFooter() {
  const m = getMessages();
  const social = siteConfig.social.filter((link) => link.url);
  const telegram = social.find((link) => link.id === "telegram");
  const instagram = social.find((link) => link.id === "instagram");

  return (
    <footer className="mt-auto border-t border-line bg-surface pb-16 text-muted lg:pb-0">
      <Container className="flex flex-col gap-8 py-8 sm:py-10">
        <div className="grid gap-8 md:grid-cols-[1.5fr_1fr]">
          <div className="flex flex-col items-start gap-3">
            <Image src={logo} alt="" width={40} height={40} className="h-10 w-10" />
            <p className="max-w-md text-sm text-muted">{m.site.description}</p>
          </div>
          {/* Target of the partnership contact link on the home page. */}
          <div id="contacts" className="flex scroll-mt-20 flex-col gap-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-ink">
              {m.footer.contacts}
            </p>
            {telegram && (
              <a
                href={telegram.url}
                target="_blank"
                rel="noopener noreferrer"
                className={contactClass}
              >
                <TelegramIcon className="h-4 w-4 text-ink" />
                {m.footer.social.telegram}
                <span className="sr-only">{m.common.opensInNewTab}</span>
              </a>
            )}
            {instagram && (
              <a
                href={instagram.url}
                target="_blank"
                rel="noopener noreferrer"
                className={contactClass}
              >
                <InstagramIcon className="h-4 w-4 text-ink" />
                {m.footer.social.instagram}
                <span className="sr-only">{m.common.opensInNewTab}</span>
              </a>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-4 border-t border-line pt-5 md:flex-row md:items-center md:justify-between">
          <p className="text-xs text-muted">{m.footer.rights}</p>
          <div className="flex flex-wrap items-center gap-3">
            <LanguageSwitcher />
            <nav aria-label={m.footer.socialLabel}>
              <ul className="flex flex-wrap gap-2">
                {social.map((link) => (
                  <li key={link.id}>
                    <a
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex h-9 w-9 items-center justify-center rounded-sm border border-line bg-bg text-muted transition-colors duration-150 hover:border-muted/60 hover:bg-surface-hover hover:text-ink"
                    >
                      {socialIcons[link.id]}
                      <span className="sr-only">
                        {m.footer.social[link.id]} {m.common.opensInNewTab}
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
        </div>
      </Container>
    </footer>
  );
}
