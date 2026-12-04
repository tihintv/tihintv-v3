import Link from "next/link";
import { notFound } from "next/navigation";
import WatchTracker from "@/components/WatchTracker";
import VideoPlayer from "@/components/VideoPlayer";
import { getEpisodes } from "@/lib/getEpisodes";
import { getMoviesWithEpisodeMeta } from "@/lib/getMoviesWithEpisodeMeta";

// 🔥 Bổ sung Type khai báo rõ ràng để Vercel không bắt bẻ lỗi total_episodes
type MovieDetail = {
  slug: string;
  title: string;
  poster: string;
  total_episodes?: number | null;
  [key: string]: any;
};

export default async function WatchEpisodePage({
  params,
}: {
  params: Promise<{ slug: string; episode: string }>;
}) {
  const { slug, episode } = await params;

  const movies = await getMoviesWithEpisodeMeta();
  
  // 🔥 Ép kiểu (cast) về MovieDetail tại đây
  const movie =
    (movies.find((m: any) => m.slug.toLowerCase() === slug.toLowerCase()) as MovieDetail) ??
    null;

  if (!movie) return notFound();

  const rawEpisodes = await getEpisodes(slug);
  const episodes = [...rawEpisodes].sort(
    (a: any, b: any) => a.episode_number - b.episode_number
  );

  const episodeNumber = Number(episode);

  const currentEpisode = episodes.find(
    (ep: any) => ep.episode_number === episodeNumber
  );

  if (!currentEpisode) return notFound();

  const currentIndex = episodes.findIndex(
    (ep: any) => ep.episode_number === episodeNumber
  );

  const prevEpisode = currentIndex > 0 ? episodes[currentIndex - 1] : null;
  const nextEpisode =
    currentIndex < episodes.length - 1 ? episodes[currentIndex + 1] : null;

  return (
    <main className="min-h-screen bg-neutral-950">

      <WatchTracker
        movieSlug={movie.slug}
        movieTitle={movie.title}
        moviePoster={movie.poster}
        contentType="series"
        watchHref={`/watch/${slug}/${currentEpisode.episode_number}`}
        episodeNumber={currentEpisode.episode_number}
        episodeTitle={currentEpisode.title || null}
        totalEpisodes={movie.total_episodes ?? null}
      />

      {/* Điện thoại: khung phát tràn sát 2 mép màn hình cho to nhất. */}
      <div className="mx-auto max-w-6xl sm:px-4 sm:pt-6 md:px-6">
        <div className="overflow-hidden bg-black shadow-2xl sm:rounded-2xl sm:border sm:border-white/10">
          <VideoPlayer
            videoUrl={currentEpisode.video_url}
            title={`${movie.title} - Tập ${currentEpisode.episode_number}`}
            storageKey={`${movie.slug}/${currentEpisode.episode_number}`}
            poster={movie.banner || movie.poster}
            nextHref={
              nextEpisode
                ? `/watch/${slug}/${nextEpisode.episode_number}`
                : null
            }
            nextLabel={
              nextEpisode ? `Tập ${nextEpisode.episode_number}` : null
            }
          />
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-4 pb-10 pt-4 md:px-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <Link
              href={`/movie/${slug}`}
              className="line-clamp-1 text-sm text-white/60 transition hover:text-red-400"
            >
              {movie.title}
            </Link>
            <h1 className="text-xl font-bold text-white md:text-2xl">
              Tập {currentEpisode.episode_number}
              {currentEpisode.title ? ` - ${currentEpisode.title}` : ""}
            </h1>
          </div>

          <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
            {prevEpisode ? (
              <Link
                href={`/watch/${slug}/${prevEpisode.episode_number}`}
                className="rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-center text-sm font-semibold text-white transition hover:bg-white/10"
              >
                ← Tập trước
              </Link>
            ) : (
              <span className="rounded-xl border border-white/5 bg-white/[0.03] px-4 py-2.5 text-center text-sm font-semibold text-white/30">
                ← Tập trước
              </span>
            )}

            {nextEpisode ? (
              <Link
                href={`/watch/${slug}/${nextEpisode.episode_number}`}
                className="rounded-xl bg-red-600 px-4 py-2.5 text-center text-sm font-semibold text-white transition hover:bg-red-500"
              >
                Tập sau →
              </Link>
            ) : (
              <span className="rounded-xl border border-white/5 bg-white/[0.03] px-4 py-2.5 text-center text-sm font-semibold text-white/30">
                Tập sau →
              </span>
            )}
          </div>
        </div>

        <div className="mt-6 rounded-2xl border border-white/10 bg-white/[0.04] p-4 md:p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-white">Danh sách tập</h2>
            <span className="text-sm text-white/50">
              {episodes.length}
              {movie.total_episodes ? `/${movie.total_episodes}` : ""} tập
            </span>
          </div>

          <div className="grid max-h-[340px] grid-cols-4 gap-2 overflow-y-auto pr-1 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10">
            {episodes.map((ep: any) => {
              const isActive = ep.episode_number === episodeNumber;

              return (
                <Link
                  key={ep.id}
                  href={`/watch/${slug}/${ep.episode_number}`}
                  aria-current={isActive ? "page" : undefined}
                  className={`rounded-lg border px-2 py-2 text-center text-sm font-semibold transition ${
                    isActive
                      ? "border-red-600 bg-red-600 text-white"
                      : "border-white/10 bg-black/30 text-white/85 hover:border-white/25 hover:bg-white/10"
                  }`}
                >
                  {ep.episode_number}
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </main>
  );
}