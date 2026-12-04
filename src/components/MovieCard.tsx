import Image from "next/image";
import Link from "next/link";

type Movie = {
  id?: string;
  slug: string;
  title: string;
  description?: string;
  year?: number;
  genres?: string[];
  poster: string;
  banner?: string;
  featured?: boolean;
  updated_at?: string;
  content_type?: string;
  episode_count?: number;
  latest_episode_number?: number | null;
  total_episodes?: number | null;
};

type Props = {
  movie: Movie;
  variant?: "default" | "latest" | "series";
};

export default function MovieCard({
  movie,
  variant = "default",
}: Props) {
  const isSeries = movie.content_type === "series";
  const watchHref = isSeries
    ? `/watch/${movie.slug}/${movie.latest_episode_number || 1}`
    : `/watch/${movie.slug}`;

  const detailHref = `/movie/${movie.slug}`;

  let topRightBadge: string | null = null;

  if (isSeries && variant === "latest" && movie.latest_episode_number) {
    topRightBadge = `Tập ${movie.latest_episode_number}`;
  } else if (isSeries && variant === "series") {
    if (movie.total_episodes && movie.episode_count) {
      topRightBadge = `${movie.episode_count}/${movie.total_episodes}`;
    } else if (movie.latest_episode_number) {
      topRightBadge = `Tập ${movie.latest_episode_number}`;
    }
  } else if (isSeries && movie.latest_episode_number) {
    topRightBadge = `Tập ${movie.latest_episode_number}`;
  }

  // Lưu ý: KHÔNG lồng <Link> trong <Link> (thẻ <a> lồng nhau là HTML
  // sai, gây lỗi hydration #418 trên trang chủ). Nút phát là anh em
  // nằm đè lên ảnh, không nằm trong link chi tiết.
  return (
    <article className="group relative">
      <div className="relative aspect-[2/3] w-full overflow-hidden rounded-2xl border border-white/10 bg-neutral-900 shadow-[0_10px_30px_rgba(0,0,0,0.35)] transition duration-300 group-hover:-translate-y-1 group-hover:border-white/25">
        <Link href={detailHref} className="absolute inset-0 block" aria-label={movie.title}>
          <Image
            src={movie.poster}
            alt={movie.title}
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
            className="object-cover transition duration-500 group-hover:scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/10 to-transparent" />
        </Link>

        <div className="pointer-events-none absolute inset-x-2 top-2 flex items-start justify-between gap-1">
          <span className="rounded-md bg-black/70 px-2 py-0.5 text-[11px] font-semibold text-white/90 backdrop-blur-sm">
            {isSeries ? "Phim bộ" : "Phim lẻ"}
          </span>
          {topRightBadge ? (
            <span className="rounded-md bg-red-600 px-2 py-0.5 text-[11px] font-bold text-white shadow-lg">
              {topRightBadge}
            </span>
          ) : null}
        </div>

        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end gap-2 p-2.5 sm:p-3">
          <div className="min-w-0 flex-1 text-[11px] text-white/75">
            {[movie.year, ...(movie.genres?.slice(0, 1) || [])]
              .filter(Boolean)
              .join(" · ")}
          </div>
          <Link
            href={watchHref}
            aria-label={`Xem ${movie.title}`}
            className="pointer-events-auto flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-red-600 text-white shadow-[0_6px_20px_rgba(220,38,38,0.45)] transition hover:scale-110 hover:bg-red-500 sm:h-10 sm:w-10"
          >
            <svg viewBox="0 0 24 24" fill="currentColor" className="ml-0.5 h-4 w-4 sm:h-5 sm:w-5" aria-hidden>
              <path d="M8 5.14v14l11-7-11-7Z" />
            </svg>
          </Link>
        </div>
      </div>

      <Link href={detailHref} className="mt-2 block px-0.5">
        <h3
          title={movie.title}
          className="line-clamp-2 text-sm font-semibold leading-snug text-white/90 transition group-hover:text-red-400 sm:text-[15px]"
        >
          {movie.title}
        </h3>
      </Link>
    </article>
  );
}
