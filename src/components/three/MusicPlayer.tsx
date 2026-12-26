"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Image from "next/image";
import {
  AudioLines, ExternalLink, Library, Link2, ListMusic, Music, Pause, Play,
  Repeat, Repeat1, SkipBack, SkipForward, Volume2, VolumeX,
} from "lucide-react";
import type { RigConfig } from "./rigConfig";
import styles from "./MusicPlayer.module.css";

const LINK_KEY = "ikkun-laptop-music-v1";
const YOUTUBE = "https://www.youtube.com";

type Source = { kind: "audio" | "youtube" | "embed"; src: string; link: string; title: string };

function resolveLink(input: string): Source | null {
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    return null;
  }
  if (!/^https?:$/.test(url.protocol)) return null;
  const host = url.hostname.replace(/^(www|m)\./, "");
  const link = url.href;
  const parts = url.pathname.split("/");
  if (host === "youtube.com" || host === "youtu.be") {
    const id = host === "youtu.be" ? parts[1] : parts[1] === "watch" ? url.searchParams.get("v")
      : ["embed", "shorts", "live"].includes(parts[1]) ? parts[2] : "";
    if (!id || !/^[\w-]{11}$/.test(id)) return null;
    const src = new URL("/embed/" + id, YOUTUBE);
    src.search = new URLSearchParams({ autoplay: "1", enablejsapi: "1", origin: window.location.origin }).toString();
    return { kind: "youtube", src: src.href, link, title: "YouTube" };
  }
  if (/\.(mp3|wav|ogg|m4a|flac)$/i.test(url.pathname)) {
    return { kind: "audio", src: link, link, title: parts.at(-1) || host };
  }
  if (host === "open.spotify.com" && parts[1] !== "embed") url.pathname = "/embed" + url.pathname;
  return { kind: "embed", src: url.href, link, title: host };
}

function time(seconds: number) {
  return Math.floor(seconds / 60) + ":" + String(Math.floor(seconds % 60)).padStart(2, "0");
}

function song(title: string) {
  const split = title.indexOf(": ");
  return split < 1 ? { name: title, album: "" } : { name: title.slice(split + 2), album: title.slice(0, split) };
}

function Artwork({ src }: { src?: string }) {
  const [failed, setFailed] = useState("");
  return src && failed !== src
    ? <Image unoptimized width={400} height={400} src={src} alt="" draggable={false} onError={() => setFailed(src)} />
    : <Music aria-hidden="true" size="44%" />;
}

interface PlayerProps {
  locale: "vi" | "en";
  rig: RigConfig;
  autoPlay: boolean;
  visible: boolean;
}

export function MusicPlayer({ locale, rig, autoPlay, visible }: PlayerProps) {
  const vi = locale === "vi";
  const tracks = rig.musicPlaylist;
  const [trackId, setTrackId] = useState<string | undefined>(tracks[0]?.id);
  const [source, setSource] = useState<Source | null>(null);
  const [linkInput, setLinkInput] = useState(() => {
    try { return localStorage.getItem(LINK_KEY) ?? ""; } catch { return ""; }
  });
  const [invalid, setInvalid] = useState(false);
  const [view, setView] = useState<"album" | "queue" | "link">("album");
  const [playing, setPlaying] = useState(false);
  const [repeat, setRepeat] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(100);
  const [muted, setMuted] = useState(false);
  const [error, setError] = useState<"blocked" | "failed" | null>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const shouldPlay = useRef(autoPlay);
  const index = Math.max(0, tracks.findIndex((track) => track.id === trackId));
  const track = tracks[index];
  const embed = source && source.kind !== "audio";
  const src = source?.src ?? track?.src;
  const level = muted || !rig.soundEnabled ? 0 : Math.round(volume * rig.soundVolume / 100);
  const { name, album } = song(source?.title ?? track?.title ?? "");
  const playLabel = playing ? (vi ? "Tạm dừng" : "Pause") : (vi ? "Phát nhạc" : "Play");
  const now = vi ? "Đang phát" : "Now playing";
  const queue = vi ? "Danh sách phát" : "Queue";
  const linkLabel = vi ? "Liên kết" : "Link";

  function command(func: string, args: number[] = []) {
    frame.current?.contentWindow?.postMessage(JSON.stringify({ event: "command", func, args }), YOUTUBE);
  }

  useEffect(() => {
    if (audio.current) {
      audio.current.muted = !level;
      audio.current.volume = level / 100;
    }
    if (source?.kind === "youtube") {
      command(level ? "unMute" : "mute");
      command("setVolume", [level]);
    }
  }, [level, source, src]);

  useEffect(() => {
    if (source?.kind !== "youtube") return;
    const receive = (event: MessageEvent) => {
      if (event.origin !== YOUTUBE || event.source !== frame.current?.contentWindow) return;
      let message;
      try { message = JSON.parse(event.data); } catch { return; }
      if (message?.event === "onError") setError("failed");
      if (message?.event === "onAutoplayBlocked") setError("blocked");
      if (message?.info?.playerState === 1) setError(null);
    };
    window.addEventListener("message", receive);
    return () => window.removeEventListener("message", receive);
  }, [source]);

  function play(el: HTMLAudioElement) {
    setError(null);
    void el.play().catch((reason) => {
      if (audio.current !== el || reason.name === "AbortError") return;
      setError(reason.name === "NotAllowedError" ? "blocked" : "failed");
    });
  }

  function resetProgress() {
    setElapsed(0);
    setDuration(0);
    setPlaying(false);
    setError(null);
  }

  if (trackId !== track?.id) {
    setTrackId(track?.id);
    if (!source) resetProgress();
  }

  function selectTrack(next: number) {
    const selected = tracks[next];
    if (!selected) return;
    if (!source && selected.id === track.id && audio.current) {
      audio.current.currentTime = 0;
      play(audio.current);
      return;
    }
    resetProgress();
    shouldPlay.current = true;
    setSource(null);
    setTrackId(selected.id);
  }

  function submitLink(e: FormEvent) {
    e.preventDefault();
    const next = resolveLink(linkInput.trim());
    setInvalid(!next);
    if (!next) return;
    try { localStorage.setItem(LINK_KEY, next.link); } catch { /* Storage may be disabled. */ }
    if (source?.src === next.src && audio.current) {
      play(audio.current);
      return;
    }
    resetProgress();
    shouldPlay.current = true;
    setSource(next);
  }

  return (
    <section className={styles.player} hidden={!visible} aria-label="Music Player">
      {!embed && src && (
        <audio ref={audio} key={source ? "url-" + src : track.id + src} src={src} preload="metadata"
          loop={repeat} muted={!level}
          onLoadedMetadata={({ currentTarget: el }) => {
            setDuration(Number.isFinite(el.duration) ? el.duration : 0);
            if (shouldPlay.current) {
              shouldPlay.current = false;
              play(el);
            }
          }}
          onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
          onTimeUpdate={(e) => setElapsed(e.currentTarget.currentTime)}
          onError={() => { setPlaying(false); setError("failed"); }}
          onEnded={() => { if (!source) selectTrack((index + 1) % tracks.length); }} />
      )}
      {track?.cover && !source && <div className={styles.blur} style={{ backgroundImage: 'url("' + track.cover + '")' }} />}
      <div className={styles.shell}>
        <nav className={styles.nav}>
          <button aria-pressed={view !== "link"} className={styles.wide} onClick={() => setView("album")}>
            <Library />{vi ? "Thư viện" : "Library"}
          </button>
          <button aria-pressed={view === "album"} className={styles.small} onClick={() => setView("album")}>
            <AudioLines />{now}
          </button>
          <button aria-pressed={view === "queue"} className={styles.small} onClick={() => setView("queue")}>
            <ListMusic />{vi ? "Danh sách" : "Queue"}
          </button>
          <button aria-pressed={view === "link"} onClick={() => setView("link")}>
            <Link2 />{linkLabel}
          </button>
        </nav>
        <div className={styles.library} data-view={view} hidden={view === "link"}>
          <div className={styles.album}>
            <div className={styles.cover}><Artwork src={source ? undefined : track?.cover} /></div>
            <h2 title={name}>{name || (vi ? "Chưa có bài hát" : "No tracks yet")}</h2>
            {album && <p>{album}</p>}
            {source && <button onClick={() => setView("link")}><Link2 />{vi ? "Xem nguồn phát" : "View source"}</button>}
          </div>
          <div className={styles.queue}>
            <h3><ListMusic />{queue}<span>{tracks.length} {vi ? "bài" : tracks.length === 1 ? "track" : "tracks"}</span></h3>
            <div className={styles.list}>
              {tracks.map((item, i) => {
                const current = !source && i === index;
                const title = song(item.title);
                return (
                  <button key={item.id} aria-current={current} title={item.title} onClick={() => selectTrack(i)}>
                    <span className={styles.number}>{current && playing ? <AudioLines /> : String(i + 1).padStart(2, "0")}</span>
                    <span className={styles.thumb}><Artwork src={item.cover} /></span>
                    <span className={styles.meta}><b>{title.name}</b>{title.album && <span>{title.album}</span>}</span>
                    {current && <Music size={16} />}
                  </button>
                );
              })}
              {!tracks.length && <button onClick={() => setView("link")}><Link2 />{vi ? "Phát từ liên kết" : "Play from a link"}</button>}
            </div>
          </div>
        </div>
        <div className={styles.links} hidden={view !== "link"}>
          <form onSubmit={submitLink}>
            <input type="url" aria-label={vi ? "Liên kết nhạc" : "Music URL"} required
              value={linkInput} onChange={(e) => { setLinkInput(e.target.value); setInvalid(false); }}
              placeholder="YouTube, Spotify, MP3…" />
            <button type="submit"><Play />{vi ? "Phát" : "Play"}</button>
          </form>
          {invalid && <p role="alert">{vi ? "Kiểm tra lại liên kết." : "Check your link."}</p>}
          {embed ? (
            <iframe ref={frame} title={source.title} src={source.src} allow="autoplay; encrypted-media; picture-in-picture"
              onLoad={() => {
                if (source.kind !== "youtube") return;
                frame.current?.contentWindow?.postMessage(JSON.stringify({ event: "listening" }), YOUTUBE);
                command(level ? "unMute" : "mute");
                command("setVolume", [level]);
              }} />
          ) : (
            <div className={styles.hint}><Link2 />
              {source ? name : vi ? "Dán liên kết YouTube, Spotify hoặc tệp âm thanh để phát." : "Paste a YouTube, Spotify or audio file link to play."}
            </div>
          )}
        </div>
        {error && <p role="status" className={styles.error}>{error === "blocked"
          ? (vi ? "Trình duyệt chặn tự động phát. Nhấn Phát để nghe." : "Autoplay blocked. Press Play to listen.")
          : (vi ? "Không tải được nguồn nhạc. Hãy thử bài khác." : "Unable to load audio. Try another track.")}</p>}
        {embed ? (
          <footer className={styles.remote}>
            <button onClick={() => setView("link")}><AudioLines />{name}</button>
            <a href={source.link} target="_blank" rel="noopener noreferrer"><ExternalLink />{vi ? "Mở tab mới" : "Open in new tab"}</a>
          </footer>
        ) : (
          <footer className={styles.footer}>
            <div className={styles.seek}>
              <span>{time(elapsed)}</span>
              <input type="range" min={0} max={duration || 1} step="0.1" disabled={!duration}
                aria-label={vi ? "Tua nhạc" : "Seek"} value={Math.min(elapsed, duration)}
                onChange={(e) => {
                  if (audio.current) audio.current.currentTime = e.target.valueAsNumber;
                  setElapsed(e.target.valueAsNumber);
                }} />
              <span>{time(duration)}</span>
            </div>
            <div className={styles.controls}>
              <div className={styles.current}>
                <span className={styles.thumb}><Artwork src={source ? undefined : track?.cover} /></span>
                <span className={styles.meta}><b>{name}</b><span>{album}</span></span>
              </div>
              <div className={styles.transport}>
                <button aria-label={vi ? "Lặp một bài" : "Repeat one"} aria-pressed={repeat}
                  onClick={() => setRepeat(!repeat)} disabled={!src}>{repeat ? <Repeat1 /> : <Repeat />}</button>
                <button disabled={!tracks.length} aria-label={vi ? "Bài trước" : "Previous track"}
                  onClick={() => selectTrack(source ? index : (index + tracks.length - 1) % tracks.length)}><SkipBack /></button>
                <button className={styles.play} aria-label={playLabel} disabled={!src} onClick={() => {
                  const el = audio.current;
                  if (!el) return;
                  if (el.paused) play(el);
                  else el.pause();
                }}>{playing ? <Pause /> : <Play />}</button>
                <button disabled={!tracks.length} aria-label={vi ? "Bài sau" : "Next track"}
                  onClick={() => selectTrack(source ? index : (index + 1) % tracks.length)}><SkipForward /></button>
              </div>
              <div className={styles.volume}>
                <button aria-label={vi ? "Tắt tiếng" : "Mute"} aria-pressed={muted}
                  onClick={() => { setMuted(!muted && volume > 0); if (!volume) setVolume(100); }}>
                  {level ? <Volume2 /> : <VolumeX />}
                </button>
                <input type="range" min={0} max={100} value={muted ? 0 : volume}
                  aria-label={vi ? "Âm lượng nhạc" : "Music volume"}
                  onChange={(e) => { setMuted(false); setVolume(e.target.valueAsNumber); }} />
              </div>
            </div>
          </footer>
        )}
      </div>
    </section>
  );
}
