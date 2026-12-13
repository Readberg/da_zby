"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { PlayIcon } from "@/components/ui/icons";
import { cx } from "@/lib/cx";
import { formatDate } from "@/lib/time";
import type { Video } from "@/server/services/videos";
import { useMessages, useLocale } from "@/i18n/client";

/** The 1280-pixel picture of a video; the feed only gives the 480-pixel one, too soft for the big cover. */
function largeThumbnail(video: Video) {
  return video.thumbnailUrl.replace("/hqdefault.jpg", "/maxresdefault.jpg");
}

function embedUrl(id: string, autoplay: boolean) {
  return `https://www.youtube-nocookie.com/embed/${id}?rel=0${autoplay ? "&autoplay=1" : ""}`;
}

/**
 * Cover of the newest video plus a grid of the others. The cover is a picture with a Play button;
 * the standard YouTube player (about 1 MB of third-party code) is put on the page only after the
 * click, so it never competes with the first screen (DAZBY-112, DAZBY-115). Picking another video
 * from the grid starts it at once.
 */
export function VideoShowcase({ videos }: { videos: Video[] }) {
  const locale = useLocale();
  const t = useMessages();
  const [selectedId, setSelectedId] = useState(videos[0]?.id);
  const [autoplay, setAutoplay] = useState(false);
  const [started, setStarted] = useState(false);
  // Videos that have no large picture on YouTube fall back to the one the feed gave.
  const [noLarge, setNoLarge] = useState<string[]>([]);
  const playerRef = useRef<HTMLDivElement>(null);

  const selected = videos.find((video) => video.id === selectedId) ?? videos[0];
  if (!selected) return null;
  const others = videos.filter((video) => video.id !== selected.id);

  function play(id: string) {
    setSelectedId(id);
    setAutoplay(true);
    setStarted(true);
    playerRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[1.65fr_1fr] lg:items-start">
      <article className="flex flex-col gap-3" aria-labelledby="current-video-title">
        <div
          ref={playerRef}
          className="relative aspect-video w-full scroll-mt-16 overflow-hidden rounded-md bg-black"
        >
          {started ? (
            <iframe
              key={selected.id}
              src={embedUrl(selected.id, autoplay)}
              title={`${t.home.playerTitle}: ${selected.title}`}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              className="absolute inset-0 h-full w-full"
            />
          ) : (
            <button
              type="button"
              onClick={() => play(selected.id)}
              aria-label={`${t.home.playVideo}: ${selected.title}`}
              className="group absolute inset-0 flex h-full w-full cursor-pointer items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent"
            >
              <Image
                src={
                  noLarge.includes(selected.id) ? selected.thumbnailUrl : largeThumbnail(selected)
                }
                alt=""
                fill
                sizes="(min-width: 1024px) 60vw, 100vw"
                quality={85}
                onError={() =>
                  setNoLarge((ids) => (ids.includes(selected.id) ? ids : [...ids, selected.id]))
                }
                className="object-cover"
              />
              <span
                aria-hidden="true"
                className="absolute inset-0 bg-black/20 transition-colors duration-150 group-hover:bg-black/10"
              />
              <span className="relative flex h-14 w-14 items-center justify-center rounded-full bg-bg/90 text-ink transition-colors duration-150 group-hover:bg-accent group-hover:text-black">
                <PlayIcon className="ml-0.5 h-7 w-7" />
              </span>
            </button>
          )}
        </div>
        <div className="flex flex-col gap-1">
          <h2 id="current-video-title" className="text-h3 font-semibold leading-snug text-ink">
            {selected.title}
          </h2>
          <p className="flex flex-wrap items-center gap-x-4 text-xs text-muted">
            <time dateTime={selected.publishedAt}>
              {formatDate(selected.publishedAt, undefined, locale)}
            </time>
            <a
              href={selected.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-8 items-center text-muted underline underline-offset-4 hover:text-ink"
            >
              {t.home.watchOnYoutube}
              <span className="sr-only"> {t.common.opensInNewTab}</span>
            </a>
          </p>
        </div>
      </article>

      {others.length > 0 && (
        <section aria-labelledby="more-videos-title" className="flex flex-col gap-3">
          <h2 id="more-videos-title" className="text-sm font-semibold text-muted">
            {t.home.moreVideos}
          </h2>
          <ul className="grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 lg:grid-cols-1 lg:gap-3">
            {others.map((video) => (
              <li key={video.id}>
                <button
                  type="button"
                  onClick={() => play(video.id)}
                  className={cx(
                    "group flex w-full cursor-pointer flex-col gap-2.5 rounded-sm text-left transition-colors duration-150 lg:flex-row lg:items-start",
                  )}
                >
                  <span className="relative aspect-video w-full shrink-0 overflow-hidden rounded-sm bg-surface lg:w-36">
                    <Image
                      src={video.thumbnailUrl}
                      alt=""
                      fill
                      sizes="(min-width: 1024px) 144px, (min-width: 480px) 50vw, 100vw"
                      className="object-cover"
                    />
                  </span>
                  <span className="flex min-w-0 flex-col gap-1">
                    <span className="line-clamp-2 text-sm font-medium leading-snug text-ink group-hover:text-accent">
                      {video.title}
                    </span>
                    <time dateTime={video.publishedAt} className="text-xs text-muted">
                      {formatDate(video.publishedAt, undefined, locale)}
                    </time>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
