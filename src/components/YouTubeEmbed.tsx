import { useEffect, useState } from "react";
import { embedUrl, posterUrl, type FormClip } from "../lib/formVideos";

const ALLOW =
  "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";

/**
 * A still and a play control first. The YouTube player is a large iframe, and
 * loading it lazily inside the sliding panes left a blank box that never
 * painted. The iframe is created on the tap, eager, and with a Referer so
 * YouTube will configure the player.
 */
export function YouTubeEmbed({ clip, title }: { clip: FormClip; title: string }) {
  const [playing, setPlaying] = useState(false);
  const [posterOk, setPosterOk] = useState(true);

  useEffect(() => {
    const hosts = ["https://www.youtube.com", "https://i.ytimg.com"];
    const links = hosts.map((href) => {
      const link = document.createElement("link");
      link.rel = "preconnect";
      link.href = href;
      document.head.appendChild(link);
      return link;
    });
    return () => {
      for (const link of links) link.remove();
    };
  }, []);

  if (playing) {
    return (
      <div className="relative h-full w-full bg-surface">
        <p className="absolute inset-0 flex items-center justify-center text-[13px] text-muted">
          Loading
        </p>
        <iframe
          className="relative h-full w-full"
          src={embedUrl(clip, { autoplay: true })}
          title={title}
          width={640}
          height={360}
          referrerPolicy="strict-origin-when-cross-origin"
          allow={ALLOW}
          allowFullScreen
        />
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => setPlaying(true)}
      className="relative block h-full w-full bg-surface text-ink"
      aria-label={`Play ${title}`}
    >
      {posterOk ? (
        <img
          src={posterUrl(clip.videoId)}
          alt=""
          width={480}
          height={360}
          decoding="async"
          draggable={false}
          onError={() => setPosterOk(false)}
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : null}
      <span className="absolute inset-0 flex items-center justify-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-full border border-hairline bg-bg">
          <svg viewBox="0 0 24 24" className="ml-0.5 h-6 w-6" aria-hidden="true">
            <path d="M8.5 6.8v10.4L17.2 12 8.5 6.8Z" fill="currentColor" />
          </svg>
        </span>
      </span>
    </button>
  );
}
