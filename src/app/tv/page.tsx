import Image from "next/image";
import Link from "next/link";
import { supabase } from "@/lib/supabaseClient";
import TvNavigation from "./TvNavigation";

const PAGE_SIZE = 24;
const buttonClass = "inline-flex min-h-12 items-center rounded-lg bg-neutral-800 px-4 py-2 font-semibold hover:bg-neutral-700";

function catalogHref(query: string, page: number) {
  const params = new URLSearchParams();
  if (query) params.set("q", query);
  if (page > 1) params.set("page", String(page));
  return params.size ? `/tv?${params}` : "/tv";
}

export default async function TvCatalog({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[]; page?: string | string[] }>;
}) {
  const params = await searchParams;
  const query = typeof params.q === "string" ? params.q.trim().slice(0, 80) : "";
  const requestedPage = typeof params.page === "string" ? Number(params.page) : 1;
  const page = Number.isInteger(requestedPage) && requestedPage > 0 && requestedPage <= 10000
    ? requestedPage
    : 1;
  const offset = (page - 1) * PAGE_SIZE;

  let request = supabase
    .from("movies")
    .select("slug,title,poster,year,content_type")
    .order("updated_at", { ascending: false })
    .order("slug");
  if (query) request = request.ilike("title", `%${query.replace(/[\\%_]/g, "\\$&")}%`);
  const { data, error } = await request.range(offset, offset + PAGE_SIZE);
  if (error) console.error("TV catalog:", error.message);
  const movies = data?.slice(0, PAGE_SIZE) ?? [];

  return (
    <TvNavigation key={catalogHref(query, page)}>
      <header className="mb-8 flex flex-wrap items-end justify-between gap-5">
        <div>
          <p className="mb-2 text-lg font-bold text-red-400">TiHinTV</p>
          <h1 className="text-3xl font-bold lg:text-5xl">Xem trên TV</h1>
          <p className="mt-3 text-base text-neutral-300 lg:text-lg">
            Dùng phím mũi tên để chọn, OK để mở.
          </p>
        </div>
        <Link href="/" className={buttonClass}>Trang web</Link>
      </header>

      <form action="/tv" role="search" className="mb-8 flex flex-wrap gap-3">
        <input
          type="search"
          name="q"
          defaultValue={query}
          maxLength={80}
          placeholder="Tên phim"
          aria-label="Tên phim"
          className="min-h-12 min-w-0 rounded-lg border border-neutral-600 bg-neutral-900 px-4"
        />
        <button type="submit" className={buttonClass}>Tìm phim</button>
        {query && <Link href="/tv" className={buttonClass}>Xóa tìm kiếm</Link>}
      </form>

      {error ? (
        <p role="alert">Chưa tải được danh sách phim. Hãy thử tải lại trang.</p>
      ) : movies.length ? (
        <ul aria-label="Danh sách phim" className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6">
          {movies.map((movie, index) => (
            <li key={movie.slug} className="min-w-0">
              <Link
                href={`/tv/${encodeURIComponent(movie.slug)}`}
                prefetch={false}
                data-tv-start={index === 0 ? "" : undefined}
                className="block h-full rounded-xl bg-neutral-900 hover:bg-neutral-800"
              >
                <div className="relative aspect-[2/3] overflow-hidden rounded-t-xl bg-neutral-800">
                  {movie.poster?.startsWith("/") && (
                    <Image
                      src={movie.poster}
                      alt=""
                      fill
                      sizes="(max-width: 639px) 45vw, (max-width: 1023px) 30vw, 18vw"
                      className="object-cover"
                    />
                  )}
                </div>
                <div className="p-3">
                  <p className="line-clamp-2 text-base font-semibold lg:text-lg">{movie.title}</p>
                  <p className="mt-1 text-neutral-400">
                    {movie.content_type === "series" ? "Phim bộ" : "Phim lẻ"}{movie.year ? ` · ${movie.year}` : ""}
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p role="status">Không có phim phù hợp.</p>
      )}

      {(page > 1 || (data?.length ?? 0) > PAGE_SIZE) && (
        <nav aria-label="Trang danh mục" className="mt-8 flex items-center gap-4">
          {page > 1 && <Link href={catalogHref(query, page - 1)} className={buttonClass}>Trang trước</Link>}
          <span className="text-neutral-300">Trang {page}</span>
          {(data?.length ?? 0) > PAGE_SIZE && <Link href={catalogHref(query, page + 1)} className={buttonClass}>Trang sau</Link>}
        </nav>
      )}
    </TvNavigation>
  );
}
