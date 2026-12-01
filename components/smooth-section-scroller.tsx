"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Lenis from "lenis";
import { cn } from "@/lib/utils";

const DESKTOP_MIN_WIDTH = 1024;
const SECTIONS = [
  { id: "podium", label: "Panggung Juara Minggu Lalu" },
  { id: "analitik", label: "Analitik Minggu Ini" },
] as const;

function isInsideLocalScrollArea(target: EventTarget | null) {
  return target instanceof HTMLElement && Boolean(target.closest("[data-lenis-prevent]"));
}

export function SmoothSectionScroller() {
  const [activeIndex, setActiveIndex] = useState(0);
  const activeRef = useRef(0);
  const lenisRef = useRef<Lenis | null>(null);
  const snappingRef = useRef(false);
  const unlockTimerRef = useRef<number | null>(null);

  const scrollToSection = useCallback((index: number) => {
    const clamped = Math.max(0, Math.min(SECTIONS.length - 1, index));
    const el = document.getElementById(SECTIONS[clamped].id);
    if (!el) return;

    activeRef.current = clamped;
    setActiveIndex(clamped);

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reducedMotion || !lenisRef.current || window.innerWidth < DESKTOP_MIN_WIDTH) {
      el.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth" });
      return;
    }

    snappingRef.current = true;
    if (unlockTimerRef.current) window.clearTimeout(unlockTimerRef.current);

    lenisRef.current.scrollTo(el, {
      duration: 0.9,
      lock: true,
      easing: (t) => 1 - Math.pow(1 - t, 3),
    });

    unlockTimerRef.current = window.setTimeout(() => {
      snappingRef.current = false;
    }, 950);
  }, []);

  useEffect(() => {
    const desktopQuery = window.matchMedia(`(min-width: ${DESKTOP_MIN_WIDTH}px)`);
    const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let rafId = 0;

    const stopLenis = () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      lenisRef.current?.destroy();
      lenisRef.current = null;
    };

    const syncLenis = () => {
      if (!desktopQuery.matches || reducedMotionQuery.matches) {
        stopLenis();
        return;
      }
      if (lenisRef.current) return;
      const lenis = new Lenis({
        duration: 0.9,
        smoothWheel: true,
        easing: (t) => 1 - Math.pow(1 - t, 3),
      });
      lenisRef.current = lenis;
      const raf = (time: number) => {
        lenis.raf(time);
        rafId = window.requestAnimationFrame(raf);
      };
      rafId = window.requestAnimationFrame(raf);
    };

    syncLenis();
    desktopQuery.addEventListener("change", syncLenis);
    reducedMotionQuery.addEventListener("change", syncLenis);

    const elements = SECTIONS.map((s) => document.getElementById(s.id)).filter(
      (el): el is HTMLElement => Boolean(el),
    );

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.5) {
            const idx = SECTIONS.findIndex((s) => s.id === entry.target.id);
            if (idx !== -1) {
              activeRef.current = idx;
              setActiveIndex(idx);
            }
          }
        }
      },
      { threshold: [0.55] },
    );

    elements.forEach((el) => observer.observe(el));

    const onWheel = (event: WheelEvent) => {
      if (!desktopQuery.matches) return;
      if (Math.abs(event.deltaY) < 18) return;
      if (isInsideLocalScrollArea(event.target)) return;

      const direction = event.deltaY > 0 ? 1 : -1;
      const nextIndex = activeRef.current + direction;
      if (nextIndex < 0 || nextIndex >= SECTIONS.length) return;

      event.preventDefault();
      if (snappingRef.current) return;
      scrollToSection(nextIndex);
    };

    window.addEventListener("wheel", onWheel, { passive: false });

    return () => {
      window.removeEventListener("wheel", onWheel);
      desktopQuery.removeEventListener("change", syncLenis);
      reducedMotionQuery.removeEventListener("change", syncLenis);
      observer.disconnect();
      if (unlockTimerRef.current) window.clearTimeout(unlockTimerRef.current);
      stopLenis();
    };
  }, [scrollToSection]);

  return (
    <nav
      aria-label="Navigasi bagian halaman"
      className="fixed right-5 top-1/2 z-40 hidden -translate-y-1/2 flex-col items-center gap-3 lg:flex"
    >
      {SECTIONS.map((section, index) => {
        const isActive = activeIndex === index;
        return (
          <button
            key={section.id}
            type="button"
            onClick={() => scrollToSection(index)}
            aria-label={section.label}
            aria-current={isActive ? "true" : undefined}
            className="group flex size-7 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <span
              className={cn(
                "block rounded-full transition-all duration-300",
                isActive
                  ? "h-6 w-2.5 bg-primary"
                  : "size-2.5 bg-foreground/30 group-hover:bg-foreground/65",
              )}
            />
          </button>
        );
      })}
    </nav>
  );
}
