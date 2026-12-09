import Link from "next/link";
import { notFound } from "next/navigation";
import { getEpisodes } from "@/lib/getEpisodes";
import { supabase } from "@/lib/supabaseClient";
import TvNavigation from "../TvNavigation";
import TvPlayer from "../TvPlayer";

const linkClass = "inline-flex min-h-12 items-center rounded-lg bg-neutral-800 px-4 py-2 font-semibold hover:bg-neutral-700";

export default async function TvWatch({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ tap?: string | string[] }>;
}) {
  const [{ slug }, { tap }] = await Promise.all([params, searchParams]);
  const { data: movie, error } = await supabase
    .from("movies")
    .select("slug,title,content_type,video_url")
    .eq("slug", slug)
    .maybeSingle();

  if (error) {
    console.error("TV watch:", error.message);
    return (
      <TvNavigation>
        <Link href="/tv" className={linkClass}>Danh mục TV</Link>
        <p role="alert" className="mt-5">Chưa tải được phim. Hãy thử tải lại trang.</p>
      </TvNavigation>
    );
  }
  if (!movie) notFound();

  const isSeries = movie.content_type === "series";
  const episodes = isSeries ? await getEpisodes(movie.slug) : [];
  const episode = typeof tap === "string"
    ? episodes.find((item) => String(item.episode_number) === tap)
    : episodes[episodes.length - 1];
  const title = episode ? `${movie.title} · Tập ${episode.episode_number}` : movie.title;
  const source = (isSeries ? episode?.video_url : movie.video_url) ?? "";

  return (
    <TvNavigation key={`${movie.slug}/${tap ?? ""}`}>
      <header className="mb-6 flex flex-wrap items-center gap-4">
        <Link href="/tv" className={linkClass}>← Danh mục TV</Link>
        <h1 className="text-2xl font-bold lg:text-4xl">{title}</h1>
      </header>
      <div className="grid gap-7 lg:grid-cols-[minmax(0,1fr)_15rem]">
        <TvPlayer source={source} title={title} />
        {isSeries && (
          <nav aria-label="Danh sách tập">
            <h2 className="mb-3 text-xl font-semibold">Danh sách tập</h2>
            {episodes.length ? (
              <ul className="grid grid-cols-2 gap-3">
                {episodes.map((item) => {
                  const selected = item.episode_number === episode?.episode_number;
                  return (
                    <li key={item.episode_number}>
                      <Link
                        href={`/tv/${encodeURIComponent(movie.slug)}?tap=${encodeURIComponent(item.episode_number)}`}
                        prefetch={false}
                        aria-current={selected ? "page" : undefined}
                        className={`flex min-h-12 items-center justify-center rounded-lg px-2 py-2 text-center font-semibold ${selected ? "bg-red-700" : "bg-neutral-800 hover:bg-neutral-700"}`}
                      >
                        Tập {item.episode_number}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-neutral-300">Chưa có tập nào để xem.</p>
            )}
          </nav>
        )}
      </div>
    </TvNavigation>
  );
}
