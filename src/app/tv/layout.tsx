import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./tv.css";

export const metadata: Metadata = { title: "Chế độ TV" };

export default function TvLayout({ children }: { children: ReactNode }) {
  return children;
}
