import { useEffect, useRef, useState, type RefObject } from "react";
import { wallpaperPoster, isVideo, mitaWallpapers, lightweightWallpaper } from "./rigConfig";

export function ScreenWallpaper({
  src,
  laptop,
  active,
  lite,
  focused,
  videoRef,
  fade,
  onResult,
}: {
  src: string;
  laptop: boolean;
  active: boolean;
  lite: boolean;
  focused: boolean;
  videoRef?: RefObject<HTMLVideoElement | null>;
  fade?: boolean;
  onResult?: (ok: boolean) => void;
}) {
  const [failed, setFailed] = useState(false);
  const [reduced, setReduced] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const fallback = useRef<HTMLVideoElement | null>(null);
  const local = videoRef ?? fallback;
  const video = isVideo(src);
  const media = lite ? lightweightWallpaper(src) : src;
  const still = reduced || (lite && !focused);
  const poster = wallpaperPoster(src, laptop);
  const animatedImage = /\.(gif|apng)(?:[?#]|$)/i.test(src);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const el = local.current;
    const sync = () => {
      setReduced(mq.matches);
      if (!el) return;
      el.muted = true;
      if (document.hidden || !active || mq.matches) el.pause();
      else
        void el.play().catch((e) => {
          if (e.name !== "AbortError" && local.current === el) setFailed(true);
        });
    };
    sync();
    mq.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      el?.pause();
      mq.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [active, reduced, failed, local, still, media]);
  // Both supplied clips frame Mita to the right. Keep her face in portrait crops.
  const className = "absolute inset-0 w-full h-full object-cover pointer-events-none" +
    (mitaWallpapers.includes(media) ? " object-[68%_center]" : "");
  function ready(el: HTMLElement) {
    if (fade && !reduced) el.animate([{ opacity: 0 }, { opacity: 1 }], 320);
    onResult?.(true);
  }
  function fail() {
    setFailed(true);
    onResult?.(false);
  }
  if (video && !failed && !still)
    return (
      <video
        ref={local}
        src={media}
        poster={poster}
        preload="metadata"
        muted
        playsInline
        loop
        crossOrigin={laptop ? "anonymous" : undefined}
        onLoadedData={(e) => ready(e.currentTarget)}
        onError={fail}
        aria-hidden="true"
        className={className}
      />
    );
  // Native images support animated GIFs and local data URLs in both OS portals.
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={
        video || failed || (animatedImage && still) ? poster : src || poster
      }
      alt=""
      onLoad={(e) => {
        ready(e.currentTarget);
      }}
      onError={fail}
      className={className}
    />
  );
}
