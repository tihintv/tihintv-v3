import { Suspense } from "react";
import type { Metadata } from "next";
import { getMoviesWithEpisodeMeta } from "@/lib/getMoviesWithEpisodeMeta";
import MoviesClient from "@/components/MoviesClient";
import MoviesClientWithParams from "@/components/MoviesClientWithParams";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Danh sách phim",
};

export default async function MoviesPage() {
  const movies = await getMoviesWithEpisodeMeta();

  return (
    <main className="min-h-screen bg-neutral-950 text-white">
      <div className="mx-auto max-w-7xl px-4 py-6 md:px-6 md:py-8">
        <h1 className="mb-6 text-2xl font-bold md:text-3xl">Danh sách phim</h1>

        <Suspense fallback={<MoviesClient movies={movies as any} />}>
          <MoviesClientWithParams movies={movies as any} />
        </Suspense>
      </div>
    </main>
  );
}
