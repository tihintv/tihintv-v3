import { notFound, redirect } from "next/navigation";
import WatchTracker from "@/components/WatchTracker";
import { getMoviesWithEpisodeMeta } from "@/lib/getMoviesWithEpisodeMeta";
import { getEpisodes } from "@/lib/getEpisodes";
import VideoPlayer from "@/components/VideoPlayer";

export default async function WatchPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const movies = await getMoviesWithEpisodeMeta();
  const movie =
    movies.find(
      (item: any) => item.slug.toLowerCase() === slug.toLowerCase()
    ) ?? null;

  if (!movie) return notFound();

  if (movie.content_type === "series") {
    const episodes = await getEpisodes(movie.slug);

    if (!episodes.length) {
      return (
        <main className="min-h-screen bg-neutral-950">
          <div className="mx-auto max-w-6xl px-4 py-8 text-white">
            Chưa có tập nào cho phim bộ này.
          </div>
        </main>
      );
    }

    const sortedEpisodes = [...episodes].sort(
      (a: any, b: any) => a.episode_number - b.episode_number
    );

    const latestEpisode = sortedEpisodes[sortedEpisodes.length - 1];

    redirect(`/watch/${movie.slug}/${latestEpisode.episode_number}`);
  }

  return (
    <main className="min-h-screen bg-neutral-950">

      <WatchTracker
        movieSlug={movie.slug}
        movieTitle={movie.title}
        moviePoster={movie.poster}
        contentType="movie"
        watchHref={`/watch/${movie.slug}`}
      />

      <div className="mx-auto max-w-6xl sm:px-4 sm:pt-6 md:px-6">
        <div className="overflow-hidden bg-black shadow-2xl sm:rounded-2xl sm:border sm:border-white/10">
          <VideoPlayer
            videoUrl={movie.video_url || ""}
            title={movie.title}
            storageKey={movie.slug}
            poster={movie.banner || movie.poster}
          />
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-4 pb-10 pt-4 md:px-6">
        <h1 className="text-xl font-bold text-white md:text-2xl">
          {movie.title}
        </h1>

        {movie.description ? (
          <div className="mt-5 rounded-2xl border border-white/10 bg-white/[0.04] p-4 md:p-5">
            <h2 className="text-lg font-semibold text-white">Nội dung</h2>
            <p className="mt-3 leading-7 text-white/75">{movie.description}</p>
          </div>
        ) : null}
      </div>
    </main>
  );
}