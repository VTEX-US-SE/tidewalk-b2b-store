"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";

export interface HeroSlide {
  eyebrow: string;
  title: string;
  body: string;
  href: string;
  cta: string;
  images: string[];
}

/** Visitor hero (reference: NrfHero): rotating slides every 6 s, Jost display type, deep green. */
export function HeroCarousel({ slides }: { slides: HeroSlide[] }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (paused || slides.length < 2) return;
    const t = setInterval(() => setI((n) => (n + 1) % slides.length), 6000);
    return () => clearInterval(t);
  }, [paused, slides.length]);
  if (!slides.length) return null;
  const s = slides[i];

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Featured collections"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="relative overflow-hidden bg-brand-deep text-white"
    >
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.08]"
        style={{ backgroundImage: "radial-gradient(#fff 1px, transparent 1px)", backgroundSize: "22px 22px" }}
      />
      <div className="container-store relative grid min-h-[440px] items-center gap-8 py-12 md:grid-cols-2">
        <div key={i} className="animate-[fadein_.5s_ease]">
          <p className="eyebrow text-[#f1e6d0]">{s.eyebrow}</p>
          <h1 className="mt-4 font-display text-4xl font-medium uppercase leading-[1.05] tracking-wide md:text-6xl">{s.title}</h1>
          <p className="mt-5 max-w-md text-[15px] text-brand-pale">{s.body}</p>
          <Link href={s.href} className="eyebrow mt-8 inline-block bg-white px-6 py-3 text-[12px] font-semibold text-[#17211e] hover:bg-[#f1e6d0]">
            {s.cta}
          </Link>
        </div>
        <div className="relative hidden h-[360px] md:block">
          {s.images.slice(0, 3).map((src, k) => (
            <div
              key={`${i}-${k}`}
              className="absolute overflow-hidden rounded-2xl bg-white shadow-2xl"
              style={{
                width: k === 0 ? 260 : 210,
                height: k === 0 ? 300 : 240,
                left: ["8%", "52%", "30%"][k],
                top: ["4%", "10%", "38%"][k],
                transform: `rotate(${[-6, 5, -2][k]}deg)`,
                zIndex: [1, 2, 3][k],
              }}
            >
              <Image src={src} alt="" fill sizes="260px" className="object-contain p-4" priority={k === 0} />
            </div>
          ))}
        </div>
      </div>
      <div className="absolute bottom-5 left-1/2 flex -translate-x-1/2 gap-2">
        {slides.map((sl, k) => (
          <button
            key={sl.title}
            aria-label={`Show ${sl.eyebrow}`}
            aria-current={k === i}
            onClick={() => setI(k)}
            className={`h-1 rounded-full transition-all ${k === i ? "w-8 bg-white" : "w-4 bg-white/40"}`}
          />
        ))}
      </div>
      <style>{`@keyframes fadein{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}`}</style>
    </section>
  );
}
