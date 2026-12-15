"use client";

import { useState } from "react";
import { ProductImage } from "./ProductImage";

/**
 * The source's PDP gallery: big image on light gray with a thumbnail column
 * on the left at desktop; a swipeable row with dots on mobile.
 */
export function ProductGallery({ images, name, tint }: { images: string[]; name: string; tint: string }) {
  const [i, setI] = useState(0);
  const list = images.length ? images : [""];
  const current = list[Math.min(i, list.length - 1)];
  return (
    <div className="flex flex-col-reverse gap-3 md:flex-row" aria-label={`${name} images`}>
      {list.length > 1 ? (
        <ul className="hidden max-h-[640px] w-20 shrink-0 flex-col gap-2 overflow-y-auto md:flex">
          {list.map((src, k) => (
            <li key={src + k}>
              <button type="button" onClick={() => setI(k)} aria-label={`Image ${k + 1} of ${list.length}`} aria-current={k === i ? "true" : undefined}
                className={`block aspect-square w-full bg-[var(--tw-gray-100)] ${k === i ? "outline outline-1 outline-[var(--tw-ink)]" : ""}`}>
                <ProductImage src={src} alt="" tint={tint} className="h-full w-full p-1.5" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="relative min-w-0 flex-1">
        <div className="hidden aspect-square bg-[var(--tw-gray-100)] md:block">
          <ProductImage src={current} alt={name} tint={tint} className="h-full w-full p-10" priority />
        </div>
        <ul className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] md:hidden"
          onScroll={(e) => setI(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>
          {list.map((src, k) => (
            <li key={src + k} className="aspect-square w-full shrink-0 snap-start bg-[var(--tw-gray-100)]">
              <ProductImage src={src} alt={k === 0 ? name : ""} tint={tint} className="h-full w-full p-6" priority={k === 0} />
            </li>
          ))}
        </ul>
        {list.length > 1 ? (
          <div className="mt-2 flex justify-center gap-1.5 md:hidden" aria-hidden="true">
            {list.map((_, k) => <span key={k} className={`h-1.5 w-1.5 rounded-full ${k === i ? "bg-[var(--tw-ink)]" : "bg-[var(--tw-gray-300)]"}`} />)}
          </div>
        ) : null}
      </div>
    </div>
  );
}
