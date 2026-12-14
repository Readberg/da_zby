"use client";

import { useEffect, useState } from "react";
import { cx } from "@/lib/cx";

/**
 * The navigation of the FAQ by sections. The section being read (the last one whose top has
 * passed the upper part of the screen) is highlighted; a button leads back to the top when the
 * page is scrolled down.
 */
export function FaqNav({
  label,
  topLabel,
  sections,
}: {
  label: string;
  topLabel: string;
  sections: { id: string; title: string }[];
}) {
  const [active, setActive] = useState(sections[0]?.id ?? "");
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    function update() {
      const line = window.innerHeight * 0.3;
      let current = sections[0]?.id ?? "";
      for (const section of sections) {
        const el = document.getElementById(section.id);
        if (el && el.getBoundingClientRect().top <= line) current = section.id;
      }
      setActive(current);
      setScrolled(window.scrollY > 600);
    }
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [sections]);

  return (
    <>
      <nav
        aria-label={label}
        className="sticky top-[3.75rem] z-20 w-full min-w-0 border-b border-line bg-bg/95 py-2 backdrop-blur-sm lg:top-20 lg:self-start lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none"
      >
        <ul className="flex w-full gap-1.5 overflow-x-auto pb-1 lg:flex-col lg:gap-1 lg:overflow-visible lg:border-l lg:border-line lg:pb-0">
          {sections.map((section) => {
            const isActive = active === section.id;
            return (
              <li key={section.id} className="shrink-0 lg:shrink">
                <a
                  href={`#${section.id}`}
                  aria-current={isActive ? "location" : undefined}
                  className={cx(
                    "inline-flex min-h-8 items-center rounded-sm px-2.5 py-1 text-xs font-medium transition-colors lg:min-h-8 lg:w-full lg:rounded-none lg:border-l-2 lg:-ml-px lg:px-3 lg:py-1.5 lg:text-sm lg:leading-snug",
                    isActive
                      ? "bg-surface text-accent lg:border-accent lg:bg-transparent lg:font-semibold"
                      : "text-muted hover:text-ink lg:border-transparent",
                  )}
                >
                  {section.title}
                </a>
              </li>
            );
          })}
        </ul>
      </nav>
      {scrolled && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          className="fixed bottom-20 right-4 z-30 inline-flex h-9 cursor-pointer items-center gap-1 rounded-sm border border-line bg-surface px-3 text-xs font-medium text-ink shadow-md transition-colors hover:border-accent hover:text-accent lg:bottom-5 lg:right-5"
        >
          <span aria-hidden="true">↑</span> {topLabel}
        </button>
      )}
    </>
  );
}
