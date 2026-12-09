"use client";

import { useRef, useState } from "react";
import { formatPreviewUrl, getDriveFileId, isDirectVideo } from "@/lib/formatPreviewUrl";

const controlClass = "inline-flex min-h-12 items-center rounded-lg bg-neutral-800 px-4 py-2 text-base font-semibold hover:bg-neutral-700 disabled:opacity-45";

export default function TvPlayer({ source, title }: { source: string; title: string }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const playerRef = useRef<HTMLElement>(null);
  const [playing, setPlaying] = useState(false);
  const [canSeek, setCanSeek] = useState(false);
  const [failed, setFailed] = useState(false);
  const [message, setMessage] = useState("");

  const driveId = getDriveFileId(source);
  const url = driveId ? formatPreviewUrl(source) : source.trim();
  const direct = /^https:\/\//i.test(url) && isDirectVideo(url);
  const preview = formatPreviewUrl(url);

  async function togglePlay() {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      try {
        await video.play();
        setMessage("");
      } catch {
        setMessage("Chưa phát được video. Hãy thử lại hoặc kiểm tra định dạng và kết nối mạng.");
      }
    } else {
      video.pause();
    }
  }

  function seek(seconds: number) {
    const video = videoRef.current;
    if (video && Number.isFinite(video.duration)) {
      video.currentTime = Math.max(0, Math.min(video.duration, video.currentTime + seconds));
    }
  }

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (playerRef.current?.requestFullscreen) {
        await playerRef.current.requestFullscreen();
      } else {
        throw new Error();
      }
    } catch {
      setMessage("Trình duyệt này chưa hỗ trợ toàn màn hình cho trình phát.");
      return;
    }
    setMessage("");
  }

  if (!/^https:\/\//i.test(url)) {
    return <p role="status" className="rounded-lg bg-neutral-900 p-6">Chưa có nguồn video có thể mở trên TV.</p>;
  }

  if (!direct) {
    return (
      <section aria-label="Trình phát video">
        <div className="mb-4 flex flex-wrap items-center gap-4">
          <a
            href={driveId ? `https://drive.google.com/file/d/${driveId}/view` : preview}
            data-tv-start
            className={controlClass}
          >
            {driveId ? "Mở bằng Google Drive" : "Mở nguồn video"}
          </a>
          <p className="text-neutral-300">
            Nếu remote không chọn được nút phát trong khung, hãy thử mở nguồn video hoặc dùng chuột.
          </p>
        </div>
        <div className="relative aspect-video overflow-hidden rounded-xl bg-black">
          <iframe
            src={preview}
            title={title}
            allow="fullscreen; encrypted-media; picture-in-picture"
            allowFullScreen
            className="absolute inset-0 h-full w-full border-0"
          />
        </div>
      </section>
    );
  }

  return (
    <section
      ref={playerRef}
      aria-label="Trình phát video"
      className="tv-player rounded-xl bg-black"
      onKeyDown={(event) => {
        if (event.key === "MediaPlayPause" && !event.repeat) {
          event.preventDefault();
          void togglePlay();
        }
      }}
    >
      <video
        ref={videoRef}
        src={url}
        aria-label={title}
        playsInline
        preload="metadata"
        className="aspect-video w-full bg-black object-contain"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onDurationChange={() => setCanSeek(Number.isFinite(videoRef.current?.duration))}
        onError={() => {
          setFailed(true);
          setMessage("TV không đọc được nguồn video này. Hãy kiểm tra đường dẫn hoặc định dạng tệp.");
        }}
      />
      <div className="flex flex-wrap gap-3 p-4">
        <button type="button" className={controlClass} data-tv-start disabled={failed} onClick={togglePlay}>
          {playing ? "Tạm dừng" : "Phát video"}
        </button>
        <button type="button" className={controlClass} disabled={failed || !canSeek} onClick={() => seek(-10)}>Lùi 10 giây</button>
        <button type="button" className={controlClass} disabled={failed || !canSeek} onClick={() => seek(10)}>Tiến 10 giây</button>
        <button type="button" className={controlClass} onClick={toggleFullscreen}>Bật/tắt toàn màn hình</button>
      </div>
      {message && <p role="status" className="px-4 pb-4 text-neutral-300">{message}</p>}
    </section>
  );
}
