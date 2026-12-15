"use client";

import Link from "next/link";

import { BoltIcon, BoxIcon, BuildingIcon, CheckCircleIcon, ListIcon, QuoteIcon, TruckIcon } from "../icons";
import { Popover } from "../Popover";
import { QuickOrderPad } from "./QuickOrderPad";

const ICONS = { box: BoxIcon, bolt: BoltIcon, quote: QuoteIcon, list: ListIcon, truck: TruckIcon, check: CheckCircleIcon, building: BuildingIcon };
export type HubIcon = keyof typeof ICONS;
export interface HubLink {
  label: string;
  description: string;
  href: string;
  icon: HubIcon;
}

/** "Action Hub" and "Quick Order Pad" dropdowns (reference: NavbarActionHub, QuickOrderPad). */
export function HeaderActions({ hub, loggedIn }: { hub: HubLink[]; loggedIn: boolean }) {
  return (
    <div className="hidden items-center gap-1 lg:flex">
      <Popover label="Action Hub" icon={<BoxIcon size={18} />} width={320}>
        {(close) => (
          <ul>
            {hub.map((l) => {
              const Icon = ICONS[l.icon];
              return (
                <li key={l.href}>
                  <Link href={l.href} onClick={close} className="flex gap-3 rounded-md px-3 py-2.5 hover:bg-brand-tint">
                    <span className="mt-0.5 text-brand">
                      <Icon size={18} />
                    </span>
                    <span>
                      <span className="block text-sm font-medium text-ink">{l.label}</span>
                      <span className="block text-xs text-muted">{l.description}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Popover>
      <Popover label="Quick Order Pad" icon={<BoltIcon size={18} />} width={340}>
        {(close) => <QuickOrderPad loggedIn={loggedIn} onDone={close} />}
      </Popover>
    </div>
  );
}
