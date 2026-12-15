"use client";

import { useRef } from "react";

/** A select that submits its form on change (keeps a submit button for no-JS users). */
export function AutoSubmitSelect({
  name, defaultValue, options, label, action,
}: {
  name: string;
  defaultValue: string;
  options: { value: string; label: string }[];
  label: string;
  action: (formData: FormData) => void | Promise<void>;
}) {
  const form = useRef<HTMLFormElement>(null);
  return (
    <form ref={form} action={action} className="flex items-center gap-1">
      <label className="sr-only" htmlFor={`sel-${name}`}>{label}</label>
      <select
        id={`sel-${name}`}
        name={name}
        defaultValue={defaultValue}
        onChange={() => form.current?.requestSubmit()}
        className="max-w-[14rem] rounded-md border border-white/30 bg-white/10 px-2 py-1 text-sm text-white [&>option]:text-ink"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
      <noscript>
        <button type="submit" className="text-xs underline">Go</button>
      </noscript>
    </form>
  );
}
