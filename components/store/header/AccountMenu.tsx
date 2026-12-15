"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { logout } from "@/lib/graphql/client";

import { UserIcon } from "../icons";
import { Popover } from "../Popover";

export interface AccountMenuViewer {
  firstName: string;
  email: string;
  organization: string | null;
  unit: string | null;
}

export function AccountMenu({ viewer, links }: { viewer: AccountMenuViewer | null; links: { label: string; href: string }[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  if (!viewer) {
    return (
      <Link
        href="/login"
        className="inline-flex items-center gap-2 rounded-full border border-line px-4 py-2 text-sm font-medium text-ink hover:border-brand hover:text-brand"
      >
        <UserIcon size={18} />
        Sign in
      </Link>
    );
  }

  return (
    <Popover
      align="right"
      width={260}
      icon={<UserIcon size={18} />}
      label={<span className="max-w-[110px] truncate">{viewer.firstName}</span>}
      buttonClassName="rounded-full border border-line px-3"
    >
      {(close) => (
        <div className="text-sm">
          <div className="border-b border-line px-3 pb-3 pt-1">
            <p className="font-semibold text-ink">{viewer.email}</p>
            {viewer.organization && <p className="mt-0.5 text-muted">{viewer.organization}</p>}
            {viewer.unit && <p className="text-xs text-subtle">{viewer.unit}</p>}
          </div>
          <ul className="py-1">
            {links.map((l) => (
              <li key={l.href}>
                <Link href={l.href} onClick={close} className="block rounded-md px-3 py-2 text-ink hover:bg-brand-tint">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
          <button
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              await logout();
              close();
              router.push("/");
              router.refresh();
            }}
            className="w-full rounded-md border-t border-line px-3 py-2 text-left text-danger hover:bg-danger-bg"
          >
            {busy ? "Signing out…" : "Sign out"}
          </button>
        </div>
      )}
    </Popover>
  );
}
