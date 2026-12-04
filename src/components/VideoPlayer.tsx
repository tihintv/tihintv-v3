"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useRouter } from "next/navigation";
import {
  formatPreviewUrl,
  getDriveFileId,
  getDriveStreamUrl,
} from "@/lib/formatPreviewUrl";

// =====================================================================
// Trình phát video của TiHinTV
//
// MẶC ĐỊNH: khung Drive /preview (IframePlayer bên dưới) — ổn định nhất.
//
// CẢNH BÁO (đã kiểm chứng 04/12/2026): phát thẳng file Drive bằng khóa API
// bị Google chặn "downloadQuotaExceeded" chỉ sau vài lần mở (file phim
// 2-14GB). Vì vậy KHÔNG đặt biến NEXT_PUBLIC_GOOGLE_DRIVE_API_KEY trên
// Vercel trừ khi chuyển phim sang nơi lưu trữ khác. Phần trình phát riêng
// vẫn giữ để dùng ngay khi có link .mp4 trực tiếp (vd host video khác).
// Ngoài ra phần lớn phim là HEVC (H.265): Firefox / máy cũ không phát được.
//
// 1. Nếu có khóa NEXT_PUBLIC_GOOGLE_DRIVE_API_KEY và link là Google
//    Drive (hoặc link .mp4/.webm trực tiếp) → dùng thẻ <video> với bộ
//    nút điều khiển riêng: tự ẩn khi đang phát, chạm 2 lần 2 bên để
//    tua ±10 giây, thanh tua to dễ kéo trên điện thoại, toàn màn hình
//    xoay ngang, tốc độ phát, nhớ vị trí đang xem, tự chuyển tập.
//    Video đi THẲNG từ Google tới trình duyệt, không qua Vercel.
// 2. Nếu không có khóa, hoặc phát trực tiếp bị lỗi (file chưa chia sẻ
//    công khai, Google giới hạn lượt tải, định dạng không hỗ trợ...)
//    → tự rơi về khung nhúng /preview của Drive như trước đây, web
//    không bao giờ đen màn hình.
// =====================================================================

const DRIVE_API_KEY = process.env.NEXT_PUBLIC_GOOGLE_DRIVE_API_KEY || "";
const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2];
const HIDE_DELAY = 3000;
const SEEK_STEP = 10;
// Chờ tối đa bấy nhiêu ms để video nhận được thông tin file; quá thời
// gian mà vẫn chưa có gì thì coi như phát trực tiếp lỗi → dùng iframe.
const METADATA_TIMEOUT = 25000;

interface Props {
  videoUrl: string;
  title: string;
  /** Khóa lưu vị trí đang xem, ví dụ "giji-harem/3". */
  storageKey: string;
  poster?: string | null;
  /** Đường dẫn tập tiếp theo (để tự chuyển tập khi xem hết). */
  nextHref?: string | null;
  nextLabel?: string | null;
}

function isDirectVideo(url: string) {
  return /\.(mp4|webm|m4v|mov)(\?|#|$)/i.test(url.trim());
}

function formatTime(sec: number) {
  if (!Number.isFinite(sec) || sec < 0) sec = 0;
  const s = Math.floor(sec % 60);
  const m = Math.floor((sec / 60) % 60);
  const h = Math.floor(sec / 3600);
  const pad = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

// Ảnh bìa đi qua bộ nén ảnh của Next (nhẹ hơn nhiều so với file gốc).
function optimizedPoster(src?: string | null) {
  if (!src) return undefined;
  if (src.startsWith("/")) {
    return `/_next/image?url=${encodeURIComponent(src)}&w=1200&q=75`;
  }
  return src;
}

const POS_PREFIX = "tihintv_pos:";

function loadPosition(key: string): number {
  try {
    const raw = localStorage.getItem(POS_PREFIX + key);
    return raw ? Number(raw) || 0 : 0;
  } catch {
    return 0;
  }
}

function savePosition(key: string, sec: number) {
  try {
    if (sec <= 0) localStorage.removeItem(POS_PREFIX + key);
    else localStorage.setItem(POS_PREFIX + key, String(Math.floor(sec)));
  } catch {
    /* bộ nhớ đầy / chế độ ẩn danh: bỏ qua */
  }
}

type WebkitVideo = HTMLVideoElement & {
  webkitEnterFullscreen?: () => void;
  webkitDisplayingFullscreen?: boolean;
};

export default function VideoPlayer(props: Props) {
  const { videoUrl } = props;
  const streamUrl = isDirectVideo(videoUrl)
    ? videoUrl.trim()
    : getDriveStreamUrl(videoUrl, DRIVE_API_KEY);

  // Ghi nhớ link nào đã lỗi; đổi sang tập khác thì tự thử lại trình phát riêng.
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  if (!streamUrl || failedUrl === videoUrl) {
    return <IframePlayer {...props} />;
  }

  return (
    <NativePlayer
      key={streamUrl}
      {...props}
      src={streamUrl}
      onFail={() => setFailedUrl(videoUrl)}
    />
  );
}

// ---------------------------------------------------------------------
// Khung Drive /preview (cách phát mặc định)
//
// Máy tính: khung 16:9 nằm ngay trong trang.
// Điện thoại: khung nhỏ chỉ là ảnh bìa + nút phát. Bấm phát thì mở
// khung Drive TOÀN MÀN HÌNH (Android tự xoay ngang). Đủ chỗ thì nút của
// Drive tự xếp gọn như khi mở bằng app Drive — không còn cảnh nút bị
// cắt / chen chúc trong khung nhỏ như trước.
// ---------------------------------------------------------------------
const MOBILE_QUERY = "(max-width: 639px)";

function subscribeMobile(cb: () => void) {
  const mq = window.matchMedia(MOBILE_QUERY);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

type LockableOrientation = ScreenOrientation & {
  lock?: (o: string) => Promise<void>;
  unlock?: () => void;
};

function IframePlayer({ videoUrl, title, poster, nextHref, nextLabel }: Props) {
  const previewUrl = formatPreviewUrl(videoUrl);
  const driveId = getDriveFileId(videoUrl);
  // null = đang dựng trang trên máy chủ (chưa biết cỡ màn hình).
  const isMobile = useSyncExternalStore<boolean | null>(
    subscribeMobile,
    () => window.matchMedia(MOBILE_QUERY).matches,
    () => null
  );
  const [open, setOpen] = useState(false);
  const pushedHistory = useRef(false);

  const openTheater = () => {
    setOpen(true);
    // Nút "Quay lại" của điện thoại sẽ đóng khung thay vì rời trang.
    window.history.pushState({ tihintvPlayer: true }, "");
    pushedHistory.current = true;
    const root = document.documentElement;
    if (root.requestFullscreen) {
      root
        .requestFullscreen({ navigationUI: "hide" })
        .then(() =>
          (screen.orientation as LockableOrientation)?.lock?.("landscape")
        )
        .catch(() => {
          /* iPhone không hỗ trợ: khung vẫn phủ kín màn hình */
        });
    }
  };

  const leaveFullscreen = () => {
    try {
      (screen.orientation as LockableOrientation)?.unlock?.();
    } catch {
      /* bỏ qua */
    }
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  };

  const closeTheater = () => {
    leaveFullscreen();
    setOpen(false);
    if (pushedHistory.current) {
      pushedHistory.current = false;
      window.history.back();
    }
  };

  useEffect(() => {
    if (!open) return;
    const onPop = () => {
      pushedHistory.current = false;
      leaveFullscreen();
      setOpen(false);
    };
    window.addEventListener("popstate", onPop);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("popstate", onPop);
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  const iframe = (
    <iframe
      src={previewUrl}
      className="absolute inset-0 block h-full w-full border-0"
      allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
      allowFullScreen
      title={title}
    />
  );

  return (
    <div>
      {isMobile === false ? (
        <div className="relative aspect-video w-full overflow-hidden bg-black">
          {iframe}
        </div>
      ) : (
        <button
          type="button"
          onClick={openTheater}
          disabled={isMobile === null}
          aria-label={`Phát ${title}`}
          className="group relative block aspect-video w-full overflow-hidden bg-black text-left"
        >
          {poster ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={optimizedPoster(poster)}
              alt=""
              className="absolute inset-0 h-full w-full object-cover opacity-60"
            />
          ) : null}
          <span className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-black/40" />
          <span className="absolute left-1/2 top-1/2 flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-red-600 shadow-[0_8px_30px_rgba(220,38,38,0.5)] transition group-active:scale-95">
            <PlayIcon className="ml-1 h-8 w-8" />
          </span>
          <span className="absolute inset-x-0 bottom-0 p-3">
            <span className="line-clamp-1 text-sm font-semibold text-white">
              {title}
            </span>
            <span className="text-xs text-white/60">
              Chạm để xem toàn màn hình
            </span>
          </span>
        </button>
      )}

      {open && (
        <div className="fixed inset-0 z-[100] bg-black">
          {iframe}
          <button
            type="button"
            onClick={closeTheater}
            aria-label="Đóng trình phát"
            className="absolute left-2 top-2 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur active:scale-95"
            style={{ marginTop: "env(safe-area-inset-top)", marginLeft: "env(safe-area-inset-left)" }}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" className="h-5 w-5" aria-hidden>
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </div>
      )}

      {(driveId || nextHref) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-neutral-900/80 px-3 py-2 text-xs text-white/60">
          <span>Video không chạy? Thử mở trực tiếp trên Google Drive.</span>
          <div className="flex gap-2">
            {driveId && (
              <a
                href={`https://drive.google.com/file/d/${driveId}/view`}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-lg bg-white/10 px-3 py-1.5 font-semibold text-white hover:bg-white/20"
              >
                Mở bằng Drive
              </a>
            )}
            {nextHref && (
              <a
                href={nextHref}
                className="rounded-lg bg-red-600 px-3 py-1.5 font-semibold text-white hover:bg-red-500"
              >
                {nextLabel || "Tập sau"} →
              </a>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------
// Trình phát riêng
// ---------------------------------------------------------------------
function NativePlayer({
  src,
  title,
  storageKey,
  poster,
  nextHref,
  nextLabel,
  onFail,
}: Props & { src: string; onFail: () => void }) {
  const router = useRouter();
  const wrapRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<WebkitVideo>(null);
  const seekRef = useRef<HTMLDivElement>(null);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTap = useRef<{ t: number; x: number }>({ t: 0, x: 0 });
  const lastSaved = useRef(0);
  const lastPointer = useRef<string>("mouse");

  const [playing, setPlaying] = useState(false);
  const [started, setStarted] = useState(false);
  const [requested, setRequested] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);
  const [buffered, setBuffered] = useState(0);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(1);
  const [speed, setSpeed] = useState(1);
  const [showSpeed, setShowSpeed] = useState(false);
  const [controls, setControls] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);
  const [scrubbing, setScrubbing] = useState<number | null>(null);
  const [ripple, setRipple] = useState<{ side: "left" | "right"; id: number } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [countdown, setCountdown] = useState<number | null>(null);

  // ----- hiện / ẩn nút -----
  const clearHide = () => {
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = null;
  };

  const scheduleHide = useCallback(() => {
    clearHide();
    hideTimer.current = setTimeout(() => {
      const v = videoRef.current;
      if (v && !v.paused) {
        setControls(false);
        setShowSpeed(false);
      }
    }, HIDE_DELAY);
  }, []);

  const reveal = useCallback(() => {
    setControls(true);
    scheduleHide();
  }, [scheduleHide]);

  useEffect(() => () => clearHide(), []);

  // ----- toast nhỏ giữa màn hình -----
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2200);
    return () => clearTimeout(t);
  }, [toast]);

  // ----- phát / dừng / tua -----
  const togglePlay = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused || v.ended) {
      setRequested(true);
      v.play().catch(() => {
        /* trình duyệt chặn tự phát: người dùng bấm lại là được */
      });
    } else {
      v.pause();
    }
  }, []);

  const seekBy = useCallback((delta: number) => {
    const v = videoRef.current;
    if (!v || !Number.isFinite(v.duration)) return;
    v.currentTime = Math.min(Math.max(0, v.currentTime + delta), v.duration - 0.5);
    setCurrent(v.currentTime);
  }, []);

  const toggleMute = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = !v.muted;
    if (!v.muted && v.volume === 0) v.volume = 0.5;
  }, []);

  const toggleFullscreen = useCallback(async () => {
    const wrap = wrapRef.current;
    const v = videoRef.current;
    if (!wrap || !v) return;

    if (document.fullscreenElement) {
      await document.exitFullscreen().catch(() => {});
      return;
    }

    if (wrap.requestFullscreen) {
      try {
        await wrap.requestFullscreen({ navigationUI: "hide" });
        // Điện thoại Android: xoay ngang khi toàn màn hình.
        const orientation = screen.orientation as ScreenOrientation & {
          lock?: (o: string) => Promise<void>;
        };
        await orientation?.lock?.("landscape").catch(() => {});
        return;
      } catch {
        /* rơi xuống cách của iPhone */
      }
    }
    // iPhone (Safari) không cho phóng to thẻ div, chỉ cho phóng to video.
    v.webkitEnterFullscreen?.();
  }, []);

  useEffect(() => {
    const onFs = () => {
      const fs = Boolean(document.fullscreenElement);
      setFullscreen(fs);
      if (!fs) {
        const orientation = screen.orientation as ScreenOrientation & {
          unlock?: () => void;
        };
        try {
          orientation?.unlock?.();
        } catch {
          /* bỏ qua */
        }
      }
    };
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  // ----- phím tắt trên máy tính -----
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      switch (e.key) {
        case " ":
        case "k":
        case "K":
          e.preventDefault();
          togglePlay();
          break;
        case "ArrowRight":
        case "l":
        case "L":
          e.preventDefault();
          seekBy(SEEK_STEP);
          break;
        case "ArrowLeft":
        case "j":
        case "J":
          e.preventDefault();
          seekBy(-SEEK_STEP);
          break;
        case "f":
        case "F":
          e.preventDefault();
          toggleFullscreen();
          break;
        case "m":
        case "M":
          e.preventDefault();
          toggleMute();
          break;
        default:
          return;
      }
      reveal();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [togglePlay, seekBy, toggleFullscreen, toggleMute, reveal]);

  // Chỉ gắn link video SAU khi trang đã chạy JS: nếu gắn ngay trong HTML
  // máy chủ gửi về thì trình duyệt tải thông tin video (thời lượng, lỗi...)
  // trước khi React kịp lắng nghe, nút điều khiển sẽ hiện sai 00:00.
  useEffect(() => {
    const v = videoRef.current;
    if (v && v.getAttribute("src") !== src) v.src = src;
  }, [src]);

  // ----- quá thời gian mà video không tải được gì → dùng iframe -----
  // (Chỉ đếm từ lúc người xem bấm phát: iPhone không tải trước gì cả.)
  useEffect(() => {
    if (!requested) return;
    const t = setTimeout(() => {
      const v = videoRef.current;
      if (v && v.readyState === 0) onFail();
    }, METADATA_TIMEOUT);
    return () => clearTimeout(t);
  }, [requested, onFail]);

  // ----- đếm ngược tự chuyển tập -----
  useEffect(() => {
    if (countdown === null || !nextHref) return;
    if (countdown <= 0) {
      router.push(nextHref);
      return;
    }
    const t = setTimeout(() => setCountdown((c) => (c === null ? null : c - 1)), 1000);
    return () => clearTimeout(t);
  }, [countdown, nextHref, router]);

  // ----- sự kiện của thẻ video -----
  const onLoadedMetadata = () => {
    const v = videoRef.current;
    if (!v) return;
    // Phần lớn phim trên Drive mã hóa HEVC (H.265). Trình duyệt không giải
    // mã được HEVC (vd Firefox, máy cũ) có thể chỉ phát tiếng, không hình
    // (videoWidth = 0) → chuyển sang khung Drive, Drive tự chuyển mã.
    if (v.videoWidth === 0) {
      onFail();
      return;
    }
    setDuration(v.duration);
    const saved = loadPosition(storageKey);
    if (saved > 10 && saved < v.duration - 30) {
      v.currentTime = saved;
      setCurrent(saved);
      setToast(`Tiếp tục từ ${formatTime(saved)}`);
    }
  };

  const onTimeUpdate = () => {
    const v = videoRef.current;
    if (!v) return;
    setCurrent(v.currentTime);
    if (Math.abs(v.currentTime - lastSaved.current) >= 5) {
      lastSaved.current = v.currentTime;
      savePosition(storageKey, v.currentTime);
    }
  };

  const onProgress = () => {
    const v = videoRef.current;
    if (!v || !v.buffered.length) return;
    // Lấy đoạn đã tải chứa vị trí đang xem.
    for (let i = 0; i < v.buffered.length; i++) {
      if (v.buffered.start(i) <= v.currentTime + 0.5 && v.buffered.end(i) >= v.currentTime) {
        setBuffered(v.buffered.end(i));
        return;
      }
    }
    setBuffered(v.buffered.end(v.buffered.length - 1));
  };

  const onEnded = () => {
    savePosition(storageKey, 0);
    setControls(true);
    if (nextHref) setCountdown(5);
  };

  const onError = () => {
    // Mọi lỗi (khóa sai, file không công khai, Google báo hết lượt tải
    // "downloadQuotaExceeded" — kể cả khi đang xem dở, định dạng không
    // hỗ trợ...) → chuyển sang khung Drive /preview.
    onFail();
  };

  // ----- chạm / bấm lên vùng video -----
  const onSurfacePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const now = Date.now();
    const isTouch = e.pointerType !== "mouse";
    lastPointer.current = e.pointerType;
    const side: "left" | "right" | null =
      x < rect.width * 0.35 ? "left" : x > rect.width * 0.65 ? "right" : null;

    // Điện thoại: chạm 2 lần nhanh ở 2 bên → tua ±10s (giống YouTube).
    if (
      isTouch &&
      started &&
      side &&
      now - lastTap.current.t < 320 &&
      Math.abs(x - lastTap.current.x) < 80
    ) {
      seekBy(side === "left" ? -SEEK_STEP : SEEK_STEP);
      setRipple({ side, id: now });
      lastTap.current = { t: 0, x: 0 };
      reveal();
      return;
    }
    lastTap.current = { t: now, x };

    if (!started) {
      togglePlay();
      return;
    }

    if (isTouch) {
      // Điện thoại: chạm 1 lần để hiện / ẩn nút (không dừng phim).
      if (controls) {
        clearHide();
        setControls(false);
        setShowSpeed(false);
      } else {
        reveal();
      }
    } else {
      togglePlay();
      reveal();
    }
  };

  useEffect(() => {
    if (!ripple) return;
    const t = setTimeout(() => setRipple(null), 600);
    return () => clearTimeout(t);
  }, [ripple]);

  // ----- thanh tua -----
  const timeFromPointer = (clientX: number) => {
    const bar = seekRef.current;
    if (!bar || !duration) return 0;
    const rect = bar.getBoundingClientRect();
    const ratio = Math.min(Math.max((clientX - rect.left) / rect.width, 0), 1);
    return ratio * duration;
  };

  const onSeekDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!duration) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setScrubbing(timeFromPointer(e.clientX));
    clearHide();
    setControls(true);
  };

  const onSeekMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (scrubbing === null) return;
    setScrubbing(timeFromPointer(e.clientX));
  };

  const onSeekUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (scrubbing === null) return;
    const t = timeFromPointer(e.clientX);
    const v = videoRef.current;
    if (v) v.currentTime = t;
    setCurrent(t);
    setScrubbing(null);
    scheduleHide();
  };

  const shownTime = scrubbing ?? current;
  const pct = duration ? (shownTime / duration) * 100 : 0;
  const bufPct = duration ? Math.min((buffered / duration) * 100, 100) : 0;
  const visible = controls || !playing || scrubbing !== null;

  return (
    <div
      ref={wrapRef}
      className={`group/player relative w-full select-none overflow-hidden bg-black text-white ${
        fullscreen ? "h-full" : "aspect-video"
      } ${visible ? "" : "cursor-none"}`}
      onPointerMove={(e) => {
        if (e.pointerType === "mouse") reveal();
      }}
      onMouseLeave={() => {
        if (videoRef.current && !videoRef.current.paused) setControls(false);
      }}
    >
      <video
        ref={videoRef}
        poster={optimizedPoster(poster)}
        playsInline
        preload="metadata"
        className="absolute inset-0 h-full w-full bg-black object-contain"
        onLoadedMetadata={onLoadedMetadata}
        onDurationChange={() => setDuration(videoRef.current?.duration || 0)}
        onTimeUpdate={onTimeUpdate}
        onProgress={onProgress}
        onPlay={() => {
          setPlaying(true);
          setStarted(true);
          setCountdown(null);
          scheduleHide();
        }}
        onPause={() => {
          setPlaying(false);
          setControls(true);
          clearHide();
          const v = videoRef.current;
          if (v) savePosition(storageKey, v.currentTime);
        }}
        onWaiting={() => setWaiting(true)}
        onPlaying={() => setWaiting(false)}
        onCanPlay={() => setWaiting(false)}
        onSeeking={() => setWaiting(true)}
        onSeeked={() => setWaiting(false)}
        onVolumeChange={() => {
          const v = videoRef.current;
          if (!v) return;
          setMuted(v.muted);
          setVolume(v.volume);
        }}
        onRateChange={() => setSpeed(videoRef.current?.playbackRate || 1)}
        onEnded={onEnded}
        onError={onError}
      />

      {/* Vùng chạm phủ toàn bộ video */}
      <div
        className="absolute inset-0 z-10"
        onPointerUp={onSurfacePointerUp}
        onDoubleClick={() => {
          // Chỉ chuột: chạm 2 lần trên điện thoại đã dùng để tua.
          if (lastPointer.current === "mouse") toggleFullscreen();
        }}
        onContextMenu={(e) => e.preventDefault()}
      />

      {/* Hiệu ứng tua khi chạm 2 lần */}
      {ripple && (
        <div
          key={ripple.id}
          className={`pointer-events-none absolute inset-y-0 z-20 flex w-[38%] items-center justify-center bg-white/10 ${
            ripple.side === "left" ? "left-0 rounded-r-[50%]" : "right-0 rounded-l-[50%]"
          } animate-[fadeout_0.6s_ease-out_forwards]`}
        >
          <span className="rounded-full bg-black/50 px-3 py-1.5 text-sm font-semibold">
            {ripple.side === "left" ? `« ${SEEK_STEP} giây` : `${SEEK_STEP} giây »`}
          </span>
        </div>
      )}

      {/* Vòng xoay khi đang tải */}
      {waiting && started && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-white/20 border-t-white" />
        </div>
      )}

      {/* Nút phát to lúc chưa bắt đầu */}
      {!started && (
        <button
          type="button"
          onClick={togglePlay}
          aria-label="Phát"
          className="absolute left-1/2 top-1/2 z-30 flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-red-600 shadow-[0_8px_30px_rgba(220,38,38,0.5)] transition hover:scale-105 hover:bg-red-500 sm:h-20 sm:w-20"
        >
          <PlayIcon className="ml-1 h-8 w-8 sm:h-10 sm:w-10" />
        </button>
      )}

      {/* Lớp nút điều khiển */}
      {started && (
        <div
          className={`pointer-events-none absolute inset-0 z-30 transition-opacity duration-300 ${
            visible ? "opacity-100" : "opacity-0"
          }`}
        >
          {/* Tiêu đề phía trên */}
          <div className="absolute inset-x-0 top-0 bg-gradient-to-b from-black/80 to-transparent px-3 pb-8 pt-2 sm:px-4 sm:pt-3">
            <p className="line-clamp-1 text-sm font-semibold sm:text-base">{title}</p>
          </div>

          {/* Cụm nút giữa: lùi 10s — phát/dừng — tới 10s */}
          <div className="absolute inset-0 flex items-center justify-center gap-10 sm:gap-16">
            <CenterButton label="Lùi 10 giây" onClick={() => { seekBy(-SEEK_STEP); reveal(); }} visible={visible}>
              <Rewind10Icon className="h-7 w-7 sm:h-8 sm:w-8" />
            </CenterButton>
            <CenterButton
              big
              label={playing ? "Tạm dừng" : "Phát"}
              onClick={() => { togglePlay(); reveal(); }}
              visible={visible}
            >
              {playing ? (
                <PauseIcon className="h-8 w-8 sm:h-10 sm:w-10" />
              ) : (
                <PlayIcon className="ml-1 h-8 w-8 sm:h-10 sm:w-10" />
              )}
            </CenterButton>
            <CenterButton label="Tới 10 giây" onClick={() => { seekBy(SEEK_STEP); reveal(); }} visible={visible}>
              <Forward10Icon className="h-7 w-7 sm:h-8 sm:w-8" />
            </CenterButton>
          </div>

          {/* Thanh dưới */}
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/50 to-transparent px-3 pb-1.5 pt-10 sm:px-4 sm:pb-2">
            {/* Thanh tua: vùng chạm cao 28px, thanh hiển thị mỏng */}
            <div
              ref={seekRef}
              role="slider"
              aria-label="Thanh tua"
              aria-valuemin={0}
              aria-valuemax={Math.floor(duration)}
              aria-valuenow={Math.floor(shownTime)}
              tabIndex={visible ? 0 : -1}
              className={`group/seek relative flex h-7 cursor-pointer touch-none items-center ${
                visible ? "pointer-events-auto" : ""
              }`}
              onPointerDown={onSeekDown}
              onPointerMove={onSeekMove}
              onPointerUp={onSeekUp}
              onPointerCancel={() => setScrubbing(null)}
            >
              <div
                className={`relative w-full overflow-hidden rounded-full bg-white/25 transition-[height] ${
                  scrubbing !== null ? "h-1.5" : "h-1 group-hover/seek:h-1.5"
                }`}
              >
                <div className="absolute inset-y-0 left-0 bg-white/40" style={{ width: `${bufPct}%` }} />
                <div className="absolute inset-y-0 left-0 bg-red-600" style={{ width: `${pct}%` }} />
              </div>
              <div
                className={`absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-red-600 shadow transition-transform ${
                  scrubbing !== null ? "scale-125" : "scale-100"
                }`}
                style={{ left: `${pct}%` }}
              />
              {scrubbing !== null && (
                <div
                  className="absolute bottom-7 -translate-x-1/2 rounded-md bg-black/80 px-2 py-0.5 text-xs font-semibold tabular-nums"
                  style={{ left: `clamp(24px, ${pct}%, calc(100% - 24px))` }}
                >
                  {formatTime(scrubbing)}
                </div>
              )}
            </div>

            <div className={`flex items-center gap-1 ${visible ? "pointer-events-auto" : ""}`}>
              <BarButton label={playing ? "Tạm dừng" : "Phát"} onClick={togglePlay} className="hidden sm:flex">
                {playing ? <PauseIcon className="h-5 w-5" /> : <PlayIcon className="h-5 w-5" />}
              </BarButton>

              <BarButton label={muted ? "Bật tiếng" : "Tắt tiếng"} onClick={toggleMute}>
                {muted || volume === 0 ? <MuteIcon className="h-5 w-5" /> : <VolumeIcon className="h-5 w-5" />}
              </BarButton>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={muted ? 0 : volume}
                aria-label="Âm lượng"
                onChange={(e) => {
                  const v = videoRef.current;
                  if (!v) return;
                  v.volume = Number(e.target.value);
                  v.muted = v.volume === 0;
                }}
                className="hidden h-1 w-20 cursor-pointer accent-red-600 md:block"
              />

              <span className="ml-1 text-xs font-medium tabular-nums text-white/90 sm:text-sm">
                {formatTime(shownTime)}
                <span className="text-white/50"> / {formatTime(duration)}</span>
              </span>

              <div className="ml-auto flex items-center gap-1">
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowSpeed((s) => !s)}
                    className="flex h-9 min-w-9 items-center justify-center rounded-full px-2 text-xs font-bold hover:bg-white/15 sm:text-sm"
                    aria-label="Tốc độ phát"
                  >
                    {speed === 1 ? "1x" : `${speed}x`}
                  </button>
                  {showSpeed && (
                    <div className="absolute bottom-11 right-0 z-40 w-28 overflow-hidden rounded-xl border border-white/10 bg-neutral-900/95 py-1 shadow-2xl backdrop-blur">
                      {SPEEDS.map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => {
                            if (videoRef.current) videoRef.current.playbackRate = s;
                            setShowSpeed(false);
                            reveal();
                          }}
                          className={`block w-full px-4 py-2 text-left text-sm hover:bg-white/10 ${
                            s === speed ? "font-bold text-red-500" : "text-white/90"
                          }`}
                        >
                          {s === 1 ? "Bình thường" : `${s}x`}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {nextHref && (
                  <BarButton label={nextLabel || "Tập sau"} onClick={() => router.push(nextHref)}>
                    <NextIcon className="h-5 w-5" />
                  </BarButton>
                )}

                <BarButton label={fullscreen ? "Thoát toàn màn hình" : "Toàn màn hình"} onClick={toggleFullscreen}>
                  {fullscreen ? <ExitFsIcon className="h-5 w-5" /> : <FsIcon className="h-5 w-5" />}
                </BarButton>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Thông báo nhỏ */}
      {toast && (
        <div className="pointer-events-none absolute left-1/2 top-12 z-40 -translate-x-1/2 rounded-full bg-black/75 px-4 py-1.5 text-xs font-semibold backdrop-blur sm:text-sm">
          {toast}
        </div>
      )}

      {/* Tự chuyển tập khi xem hết */}
      {countdown !== null && nextHref && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-xs rounded-2xl border border-white/10 bg-neutral-900 p-5 text-center shadow-2xl">
            <p className="text-sm text-white/60">Sắp phát</p>
            <p className="mt-1 text-lg font-bold">{nextLabel || "Tập tiếp theo"}</p>
            <p className="mt-1 text-sm text-white/60">sau {countdown} giây</p>
            <div className="mt-4 flex justify-center gap-3">
              <button
                type="button"
                onClick={() => router.push(nextHref)}
                className="rounded-xl bg-red-600 px-5 py-2 text-sm font-semibold hover:bg-red-500"
              >
                Xem ngay
              </button>
              <button
                type="button"
                onClick={() => setCountdown(null)}
                className="rounded-xl bg-white/10 px-5 py-2 text-sm font-semibold hover:bg-white/20"
              >
                Hủy
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------
// Nút & biểu tượng
// ---------------------------------------------------------------------
function CenterButton({
  children,
  label,
  onClick,
  big,
  visible,
}: {
  children: React.ReactNode;
  label: string;
  onClick: () => void;
  big?: boolean;
  visible: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      tabIndex={visible ? 0 : -1}
      className={`${visible ? "pointer-events-auto" : ""} flex items-center justify-center rounded-full bg-black/45 backdrop-blur-sm transition hover:bg-black/65 active:scale-95 ${
        big ? "h-16 w-16 sm:h-20 sm:w-20" : "h-12 w-12 sm:h-14 sm:w-14"
      }`}
    >
      {children}
    </button>
  );
}

function BarButton({
  children,
  label,
  onClick,
  className = "",
}: {
  children: React.ReactNode;
  label: string;
  onClick: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={`flex h-9 w-9 items-center justify-center rounded-full transition hover:bg-white/15 active:scale-95 ${className}`}
    >
      {children}
    </button>
  );
}

type IconProps = { className?: string };

function PlayIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d="M8 5.14v13.72a1 1 0 0 0 1.52.85l10.7-6.86a1 1 0 0 0 0-1.7L9.52 4.29A1 1 0 0 0 8 5.14Z" />
    </svg>
  );
}
function PauseIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <rect x="6" y="4.5" width="4" height="15" rx="1.2" />
      <rect x="14" y="4.5" width="4" height="15" rx="1.2" />
    </svg>
  );
}
function Rewind10Icon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
      <path d="M3 3v5h5" />
      <text x="12" y="15.5" textAnchor="middle" fontSize="7.5" fontWeight="700" fill="currentColor" stroke="none">10</text>
    </svg>
  );
}
function Forward10Icon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="M21 12a9 9 0 1 1-3-6.7L21 8" />
      <path d="M21 3v5h-5" />
      <text x="12" y="15.5" textAnchor="middle" fontSize="7.5" fontWeight="700" fill="currentColor" stroke="none">10</text>
    </svg>
  );
}
function VolumeIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="M11 5 6 9H3v6h3l5 4V5Z" fill="currentColor" />
      <path d="M15.5 8.5a5 5 0 0 1 0 7" />
      <path d="M18.5 5.5a9 9 0 0 1 0 13" />
    </svg>
  );
}
function MuteIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="M11 5 6 9H3v6h3l5 4V5Z" fill="currentColor" />
      <path d="m16 9 6 6M22 9l-6 6" />
    </svg>
  );
}
function FsIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
    </svg>
  );
}
function ExitFsIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />
    </svg>
  );
}
function NextIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d="M6 5.5v13a.8.8 0 0 0 1.25.66L16.5 12.6a.8.8 0 0 0 0-1.3L7.25 4.84A.8.8 0 0 0 6 5.5Z" />
      <rect x="16.5" y="5" width="2.5" height="14" rx="1" />
    </svg>
  );
}
