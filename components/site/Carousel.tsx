"use client";

import { Children, useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "./icons";
import { cx } from "./cx";

export type CarouselProps = {
  children: ReactNode;
  /** Accessible name of the region, e.g. "Bestsellers". */
  label: string;
  /** Slides visible per view: below 768px, 768-1199px, 1200px and up. */
  perView?: { base?: number; md?: number; lg?: number };
  /** Show a slice of the next slide (source product rows do this on mobile). */
  peek?: boolean;
  arrows?: boolean;
  dots?: boolean;
  /** "hero" puts the dots over the slide, white. */
  variant?: "default" | "hero";
  /** Autoplay interval in ms (hero only; pauses on hover/focus and with reduced motion). */
  autoplay?: number;
  className?: string;
};

/** Horizontal scroll-snap carousel with arrows and dots. Works with touch/trackpad scroll too. */
export function Carousel({ children, label, perView, peek, arrows = true, dots = true, variant = "default", autoplay, className }: CarouselProps) {
  const track = useRef<HTMLUListElement>(null);
  const [pages, setPages] = useState(1);
  const [page, setPage] = useState(0);
  const [paused, setPaused] = useState(false);
  const slides = Children.toArray(children);

  const measure = useCallback(() => {
    const el = track.current;
    if (!el) return;
    const p = Math.max(1, Math.round(el.scrollWidth / el.clientWidth));
    setPages(p);
    const max = el.scrollWidth - el.clientWidth;
    setPage(max <= 0 ? 0 : Math.round((el.scrollLeft / max) * (p - 1)));
  }, []);

  useEffect(() => {
    measure();
    const el = track.current;
    if (!el) return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    el.addEventListener("scroll", measure, { passive: true });
    return () => {
      ro.disconnect();
      el.removeEventListener("scroll", measure);
    };
  }, [measure, slides.length]);

  const goTo = useCallback((p: number) => {
    const el = track.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    const n = Math.max(1, Math.round(el.scrollWidth / el.clientWidth));
    el.scrollTo({ left: n <= 1 ? 0 : (max * p) / (n - 1) });
  }, []);

  useEffect(() => {
    if (!autoplay || paused || pages <= 1) return;
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = window.setInterval(() => goTo(page + 1 >= pages ? 0 : page + 1), autoplay);
    return () => window.clearInterval(t);
  }, [autoplay, paused, page, pages, goTo]);

  const style = {
    ...(perView?.base ? { "--tw-per-view": perView.base } : {}),
    ...(perView?.md ? { "--tw-per-view-md": perView.md } : {}),
    ...(perView?.lg ? { "--tw-per-view-lg": perView.lg } : {}),
  } as CSSProperties;

  return (
    <section
      className={cx("tw-carousel", variant === "hero" && "tw-carousel--hero", peek && "tw-carousel__peek", className)}
      style={style}
      aria-roledescription="carousel"
      aria-label={label}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
      <ul className="tw-carousel__track" ref={track}>
        {slides.map((child, i) => (
          <li key={i} className="tw-carousel__slide" aria-roledescription="slide" aria-label={`${i + 1} of ${slides.length}`}>
            {child}
          </li>
        ))}
      </ul>
      {arrows && pages > 1 ? (
        <>
          <button type="button" className="tw-carousel__arrow tw-carousel__arrow--prev" onClick={() => goTo(page - 1)} disabled={page === 0} aria-label="Previous">
            <ChevronLeft />
          </button>
          <button type="button" className="tw-carousel__arrow tw-carousel__arrow--next" onClick={() => goTo(page + 1)} disabled={page >= pages - 1} aria-label="Next">
            <ChevronRight />
          </button>
        </>
      ) : null}
      {dots && pages > 1 ? (
        <div className="tw-carousel__dots">
          {Array.from({ length: pages }, (_, i) => (
            <button key={i} type="button" className="tw-carousel__dot" aria-label={`Go to page ${i + 1}`} aria-current={i === page ? "true" : undefined} onClick={() => goTo(i)} />
          ))}
        </div>
      ) : null}
    </section>
  );
}
