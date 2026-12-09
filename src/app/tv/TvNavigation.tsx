"use client";

import { useEffect, useRef, type ReactNode } from "react";

const directions = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
} as const;

const focusable =
  'a[href], button:not(:disabled), input:not(:disabled):not([type="hidden"])';

export default function TvNavigation({ children }: { children: ReactNode }) {
  const region = useRef<HTMLElement>(null);

  useEffect(() => {
    const root = region.current;
    if (!root) return;

    const focusInitial = () => {
      const target =
        root.querySelector<HTMLElement>("[data-tv-start]:not(:disabled)") ??
        root.querySelector<HTMLElement>(focusable);
      target?.focus();
    };

    // Back/Forward can already have restored the focused element.
    if (!root.contains(document.activeElement)) focusInitial();

    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;

      const active = document.activeElement;
      if (active !== document.body && !root?.contains(active)) return;

      // Some remotes send Select instead of the browser's native Enter.
      if ((event.key === "Select" || event.key === "Accept") &&
        (active instanceof HTMLAnchorElement || active instanceof HTMLButtonElement)) {
        event.preventDefault();
        if (!event.repeat) active.click();
        return;
      }

      const direction = directions[event.key as keyof typeof directions];
      if (!direction || (active instanceof HTMLInputElement && direction[0])) return;
      event.preventDefault();
      if (!(active instanceof HTMLElement) || active === document.body) {
        focusInitial();
        return;
      }

      const [dx, dy] = direction;
      const from = active.getBoundingClientRect();
      const fullscreen = document.fullscreenElement;
      const scope = fullscreen && root?.contains(fullscreen) ? fullscreen : root;
      const candidates = scope?.querySelectorAll<HTMLElement>(focusable);
      let next: HTMLElement | undefined;
      let best = Infinity;
      let bestInLine = false;

      candidates?.forEach((candidate) => {
        if (candidate === active || candidate.tabIndex < 0 || !candidate.getClientRects().length) return;
        const to = candidate.getBoundingClientRect();
        const forward = dx
          ? dx * (to.left - from.left + (to.width - from.width) / 2)
          : dy * (to.top - from.top + (to.height - from.height) / 2);
        if (forward <= 2) return;

        // Prefer targets that overlap the current row or column.
        const cross = dx
          ? Math.max(0, to.top - from.bottom, from.top - to.bottom)
          : Math.max(0, to.left - from.right, from.left - to.right);
        const centerOffset = dx
          ? Math.abs(to.top - from.top + (to.height - from.height) / 2)
          : Math.abs(to.left - from.left + (to.width - from.width) / 2);
        const inLine = cross === 0;
        const score = forward + 3 * cross + 0.25 * centerOffset;
        if ((inLine && !bestInLine) || (inLine === bestInLine && score < best)) {
          best = score;
          bestInLine = inLine;
          next = candidate;
        }
      });

      next?.focus({ preventScroll: true });
      next?.scrollIntoView({ block: "nearest", inline: "nearest" });
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <main ref={region} className="tv-screen mx-auto min-h-screen max-w-screen-2xl px-5 py-6 sm:px-[5vw] lg:py-10">
      {children}
    </main>
  );
}
