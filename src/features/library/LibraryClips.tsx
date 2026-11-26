import { useState } from "react";
import { useOnline } from "../../hooks/useOnline";
import {
  CREATORS,
  segmentLabel,
  type FormClip,
} from "../../lib/formVideos";
import { YouTubeEmbed } from "../../components/YouTubeEmbed";
import type { LibraryClip } from "./types";

/** Same player as form videos. The still shows immediately; the player starts on tap, and only online. */
export function LibraryClips({ clips }: { clips: LibraryClip[] }) {
  const online = useOnline();
  const [active, setActive] = useState(0);
  const clip = clips[Math.min(active, clips.length - 1)];
  if (!clip) return null;
  const others = clips.filter((item) => item !== clip);

  if (!online) {
    return (
      <p className="mt-8 max-w-[65ch] text-[15px] leading-relaxed text-muted">
        Videos need a connection. The text works offline.
      </p>
    );
  }

  return (
    <section className="mt-8" aria-label="Clips">
      <div className="overflow-hidden rounded-md border border-hairline bg-surface">
        <div className="aspect-video min-h-[200px] w-full">
          <YouTubeEmbed
            key={`${clip.videoId}-${clip.start ?? 0}`}
            clip={clip}
            title={`${CREATORS[clip.creator].name} — ${clip.label ?? "clip"}`}
          />
        </div>
      </div>
      <Caption clip={clip} />
      {others.length > 0 ? (
        <ul className="mt-3 flex flex-col gap-2">
          {others.map((other) => (
            <li key={`${other.videoId}-${other.start ?? 0}`}>
              <button
                type="button"
                onClick={() => setActive(clips.indexOf(other))}
                className="flex min-h-12 w-full items-baseline justify-between gap-3 border-b border-hairline py-3 text-left"
              >
                <span className="min-w-0">
                  <span className="block text-[15px] text-ink">
                    {other.label ?? "Clip"}
                  </span>
                  <span className="mt-0.5 block text-[13px] text-muted">
                    {CREATORS[other.creator].name}
                  </span>
                </span>
                <span className="tnum shrink-0 text-[13px] text-muted">
                  {segmentLabel(other) ?? "Play"}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

function Caption({ clip }: { clip: FormClip }) {
  const segment = segmentLabel(clip);
  const creator = CREATORS[clip.creator];
  return (
    <p className="mt-2 text-[13px] leading-relaxed text-muted">
      {clip.label ?? "Clip"}
      {segment ? <span className="tnum"> · {segment}</span> : null}
      {" · "}
      <a
        href={creator.channelUrl}
        target="_blank"
        rel="noreferrer"
        className="transition-colors duration-150 hover:text-ink"
      >
        {creator.name}
      </a>
    </p>
  );
}
