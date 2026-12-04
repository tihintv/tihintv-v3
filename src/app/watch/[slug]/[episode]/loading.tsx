export default function LoadingWatchEpisodePage() {
  return (
    <main className="min-h-screen bg-neutral-950 text-white">
      <div className="h-[65px] border-b border-white/10 bg-black sm:h-[73px]" />
      <div className="mx-auto max-w-6xl sm:px-4 sm:pt-6 md:px-6">
        {/* Cùng kích thước với khung phát thật (16:9) để không nhảy hình. */}
        <div className="aspect-video w-full animate-pulse bg-white/10 sm:rounded-2xl" />
      </div>

      <div className="mx-auto max-w-6xl px-4 pt-4 md:px-6">
        <div className="space-y-2">
          <div className="h-4 w-40 animate-pulse rounded bg-white/10" />
          <div className="h-7 w-56 animate-pulse rounded bg-white/10" />
        </div>
        <div className="mt-6 rounded-2xl border border-white/10 bg-white/[0.04] p-4 md:p-5">
          <div className="mb-4 h-6 w-32 animate-pulse rounded bg-white/10" />
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10">
            {Array.from({ length: 12 }).map((_, index) => (
              <div key={index} className="h-9 animate-pulse rounded-lg bg-white/10" />
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}
