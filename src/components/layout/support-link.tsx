import Link from "next/link";
import { HeartIcon } from "@/components/ui/icons";
import { getMessages } from "@/i18n/server";

/** Secondary header action: understated link to the support page. */
export function SupportLink() {
  const t = getMessages();
  return (
    <Link
      href="/support"
      aria-label={t.support.button}
      data-umami-event="cta-click"
      data-umami-event-where="header-support"
      className="inline-flex h-9 items-center justify-center gap-1.5 rounded-sm border border-line bg-transparent px-2.5 text-xs font-medium text-muted transition-colors duration-150 hover:border-muted/60 hover:bg-surface-hover hover:text-ink sm:px-3"
    >
      <HeartIcon className="h-3.5 w-3.5 text-muted" />
      <span className="hidden sm:inline">{t.support.button}</span>
    </Link>
  );
}
