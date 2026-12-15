"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "./icons";

export type PromoMessage = { text: string; link?: { label: string; href: string } };

export type PromoBarProps = {
  messages: (string | PromoMessage)[];
  /** Rotation interval in ms; 0 disables. */
  interval?: number;
};

/** Thin black bar above the header with rotating messages and arrows, like the source. */
export function PromoBar({ messages, interval = 6000 }: PromoBarProps) {
  const [i, setI] = useState(0);
  const n = messages.length;
  useEffect(() => {
    if (!interval || n <= 1) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = window.setInterval(() => setI((x) => (x + 1) % n), interval);
    return () => window.clearInterval(t);
  }, [interval, n]);
  if (!n) return null;
  const raw = messages[i % n];
  const m: PromoMessage = typeof raw === "string" ? { text: raw } : raw;
  return (
    <div className="tw-promo" role="region" aria-label="Announcements">
      <div className="tw-promo__inner">
        {n > 1 ? (
          <button type="button" className="tw-promo__arrow" onClick={() => setI((x) => (x - 1 + n) % n)} aria-label="Previous message">
            <ChevronLeft />
          </button>
        ) : null}
        <p className="tw-promo__msg" aria-live="polite" style={{ margin: 0 }}>
          {m.text}
          {m.link ? (
            <>
              {" "}
              <Link href={m.link.href}>{m.link.label}</Link>
            </>
          ) : null}
        </p>
        {n > 1 ? (
          <button type="button" className="tw-promo__arrow" onClick={() => setI((x) => (x + 1) % n)} aria-label="Next message">
            <ChevronRight />
          </button>
        ) : null}
      </div>
    </div>
  );
}
