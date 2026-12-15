"use client";

import Image from "next/image";
import { useState } from "react";

export function Gallery({ images, name }: { images: { url: string; alt: string }[]; name: string }) {
  const [i, setI] = useState(0);
  const current = images[i];
  return (
    <div className="flex flex-col-reverse gap-3 md:flex-row">
      {images.length > 1 && (
        <div className="flex gap-2 md:w-16 md:flex-col">
          {images.slice(0, 8).map((im, k) => (
            <button
              key={im.url + k}
              aria-label={`Show image ${k + 1}`}
              aria-current={k === i}
              onClick={() => setI(k)}
              className={`relative h-16 w-16 shrink-0 overflow-hidden rounded-md border bg-[#f4f1ea] ${k === i ? "border-brand" : "border-line hover:border-brand-muted"}`}
            >
              <Image src={im.url} alt="" fill sizes="64px" className="object-contain p-1" />
            </button>
          ))}
        </div>
      )}
      <div className="relative aspect-square flex-1 overflow-hidden rounded-card border border-line bg-[#f4f1ea]">
        {current ? (
          <Image src={current.url} alt={current.alt || name} fill sizes="(min-width:1024px) 40vw, 100vw" className="object-contain p-6" priority />
        ) : (
          <div className="grid h-full place-items-center text-sm text-muted">No image</div>
        )}
      </div>
    </div>
  );
}
