"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";

import { ChevronDown } from "./icons";

/** Header dropdown: click to toggle, closes on outside click / Escape. */
export function Popover({
  label,
  icon,
  children,
  align = "left",
  width = 280,
  buttonClassName = "",
}: {
  label: ReactNode;
  icon?: ReactNode;
  children: ReactNode | ((close: () => void) => ReactNode);
  align?: "left" | "right";
  width?: number;
  buttonClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const close = () => setOpen(false);
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-2 text-sm font-medium text-ink hover:bg-brand-tint ${buttonClassName}`}
      >
        {icon}
        {label}
        <ChevronDown size={14} className={`transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div
          id={id}
          style={{ width }}
          className={`absolute top-full z-50 mt-2 rounded-lg border border-line bg-white p-2 shadow-lg ${align === "right" ? "right-0" : "left-0"}`}
        >
          {typeof children === "function" ? children(close) : children}
        </div>
      )}
    </div>
  );
}
