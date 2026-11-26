import { describe, expect, it } from "vitest";
import { embedUrl, posterUrl, type FormClip } from "./formVideos";

const clip: FormClip = {
  videoId: "EbfdMaV7qqM",
  creator: "nippard",
  start: 90,
  end: 150,
};

describe("embedUrl", () => {
  it("uses the standard host and keeps the segment", () => {
    const url = new URL(embedUrl(clip));
    expect(url.origin).toBe("https://www.youtube.com");
    expect(url.pathname).toBe("/embed/EbfdMaV7qqM");
    expect(url.searchParams.get("playsinline")).toBe("1");
    expect(url.searchParams.get("start")).toBe("90");
    expect(url.searchParams.get("end")).toBe("150");
    expect(url.searchParams.get("autoplay")).toBeNull();
  });

  it("starts playback only when asked", () => {
    const url = new URL(embedUrl(clip, { autoplay: true }));
    expect(url.searchParams.get("autoplay")).toBe("1");
  });

  it("points the poster at the still image", () => {
    expect(posterUrl(clip.videoId)).toBe(
      "https://i.ytimg.com/vi/EbfdMaV7qqM/hqdefault.jpg",
    );
  });
});
