"use client";

import { useSearchParams } from "next/navigation";
import MoviesClient from "@/components/MoviesClient";
import type { ComponentProps } from "react";

type Movies = ComponentProps<typeof MoviesClient>["movies"];

// Đọc ?type=series|movie và ?q=... trên thanh địa chỉ (từ menu đầu
// trang hoặc ô tìm kiếm) để lọc sẵn. key đổi theo tham số để khi bấm
// menu khác thì bộ lọc được đặt lại đúng.
export default function MoviesClientWithParams({ movies }: { movies: Movies }) {
  const params = useSearchParams();
  const type = params.get("type");
  const q = params.get("q");
  return (
    <MoviesClient
      key={`${type || ""}|${q || ""}`}
      movies={movies}
      initialType={type}
      initialQuery={q ?? ""}
    />
  );
}
