"use client";

import { useRef } from "react";

/** Organization unit picker for the account bar; submits on change (button kept for no-JS). */
export function UnitSwitcher({ action, value, options }: {
  action: (formData: FormData) => void | Promise<void>;
  value: string;
  options: { value: string; label: string }[];
}) {
  const form = useRef<HTMLFormElement>(null);
  return (
    <form ref={form} action={action} className="inline-flex items-center gap-1">
      <label htmlFor="tw-unit" className="tw-accountbar__label">Buying for</label>
      <select
        id="tw-unit"
        name="unitId"
        defaultValue={value}
        onChange={() => form.current?.requestSubmit()}
        className="max-w-[13rem] rounded-[4px] border border-[var(--tw-gray-300)] bg-white px-1.5 py-0.5 text-[12px] font-bold"
      >
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      <noscript><button type="submit" className="underline">Go</button></noscript>
    </form>
  );
}
