import { getMessages } from "@/i18n/server";
import { FaqNav } from "./faq-nav";

/**
 * The FAQ of the game: the sections are listed in a navigation next to (on a phone: above) the
 * answers, and every section has an anchor, so that a hint can lead straight to its part.
 */
export function FaqView() {
  const t = getMessages().manager.faq;
  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[13rem_minmax(0,45rem)] lg:gap-8">
      <FaqNav
        label={t.nav}
        topLabel={t.top}
        sections={t.sections.map(({ id, title }) => ({ id, title }))}
      />

      <div className="flex w-full min-w-0 max-w-[720px] flex-col gap-9">
        {t.sections.map((section) => (
          <section
            key={section.id}
            id={section.id}
            aria-labelledby={`faq-${section.id}`}
            className="scroll-mt-24 border-b border-line/60 pb-8 last:border-0 last:pb-0"
          >
            <h2 id={`faq-${section.id}`} className="mb-4 text-h3 font-semibold text-ink">
              {section.title}
            </h2>
            <dl className="flex flex-col gap-5">
              {section.items.map((item) => (
                <div key={item.q} className="flex flex-col gap-1.5">
                  <dt className="text-sm font-semibold text-ink">{item.q}</dt>
                  <dd className="text-sm leading-relaxed text-muted">{item.a}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </div>
  );
}
