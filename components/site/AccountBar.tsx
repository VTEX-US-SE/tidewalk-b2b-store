import type { ReactNode } from "react";
import { ChevronDown, TruckIcon } from "./icons";
import { cx } from "./cx";

/** Same shape as `demoPersonas()` in lib/session.ts (extra fields are ignored). */
export type PersonaOption = {
  id: string;
  name: string;
  email?: string;
  title?: string | null;
  organizationName?: string | null;
  unitName?: string | null;
};
export type PersonaGroupOption = { label: string; personas: PersonaOption[] };

type FormAction = (formData: FormData) => void | Promise<void>;

export type AccountBarProps = {
  organization?: string;
  unit?: string;
  /** Buyer profile / contract name. */
  profile?: string;
  priceList?: string;
  salesRep?: { name: string; email?: string; phone?: string };
  /** Serving distribution center, e.g. "Reno, NV DC". */
  distributionCenter?: string;
  /** Free slot on the right (unit switcher, links). */
  actions?: ReactNode;

  /** Demo "Viewing as" switcher. Each option submits `userId` (and `redirectTo`) to `switchAction`. */
  personaGroups?: PersonaGroupOption[];
  currentPersonaId?: string;
  switchAction?: FormAction;
  /** Path to come back to after switching (form field `redirectTo`). */
  redirectTo?: string;
  /** Sales rep acting for a customer: red "Acting for X · Stop" pill. */
  impersonating?: { customerName: string; stopAction: FormAction };
  className?: string;
};

function Item({ label, value, secondary }: { label: string; value?: ReactNode; secondary?: boolean }) {
  if (!value) return null;
  return (
    <span className={cx("tw-accountbar__item", secondary && "tw-accountbar__item--secondary")}>
      <span className="tw-accountbar__label">{label}</span>
      <span className="tw-accountbar__value">{value}</span>
    </span>
  );
}

/** B2B context strip under the header: who is buying, for which unit, at which prices, from which DC. */
export function AccountBar({
  organization,
  unit,
  profile,
  priceList,
  salesRep,
  distributionCenter,
  actions,
  personaGroups,
  currentPersonaId,
  switchAction,
  redirectTo,
  impersonating,
  className,
}: AccountBarProps) {
  // No session, nothing to show: render nothing (no placeholder user).
  if (!organization && !unit && !impersonating && !(personaGroups?.length && switchAction) && !actions) return null;
  const hasSecondary = !!(profile || priceList || salesRep || distributionCenter);
  const secondaryItems = hasSecondary ? (
    <>
        <Item label="Profile" value={profile} />
        <Item label="Price list" value={priceList} />
        <Item
          label="Sales rep"
         
          value={
            salesRep ? (
              salesRep.email ? (
                <a href={`mailto:${salesRep.email}`} title={salesRep.phone}>
                  {salesRep.name}
                </a>
              ) : (
                salesRep.name
              )
            ) : undefined
          }
        />
        {distributionCenter ? (
          <span className="tw-accountbar__item">
            <TruckIcon />
            <span className="tw-accountbar__label">Ships from</span>
            <span className="tw-accountbar__value">{distributionCenter}</span>
          </span>
        ) : null}

    </>
  ) : null;
  const current = personaGroups?.flatMap((g) => g.personas).find((p) => p.id === currentPersonaId);
  return (
    <div className={cx("tw-accountbar", className)}>
      <div className="tw-accountbar__inner">
        {organization ? <span className="tw-accountbar__org">{organization}</span> : null}
        <Item label="Unit" value={unit} />
        {secondaryItems ? <span className="tw-accountbar__inline">{secondaryItems}</span> : null}
        {secondaryItems ? (
          <details className="tw-persona tw-accountbar__more">
            <summary className="tw-persona__summary">
              More
              <ChevronDown />
            </summary>
            <div className="tw-persona__menu tw-accountbar__more-menu">{secondaryItems}</div>
          </details>
        ) : null}

        <div className="tw-accountbar__actions">
          {impersonating ? (
            <form action={impersonating.stopAction} className="tw-acting">
              <span>
                Acting for <strong>{impersonating.customerName}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <button type="submit">Stop</button>
            </form>
          ) : null}
          {actions}
          {personaGroups?.length && switchAction ? (
            <details className="tw-persona">
              <summary className="tw-persona__summary">
                <span className="tw-accountbar__label">Viewing as</span>
                <strong>{current?.name ?? "Choose persona"}</strong>
                <ChevronDown />
              </summary>
              <form action={switchAction} className="tw-persona__menu">
                {redirectTo ? <input type="hidden" name="redirectTo" value={redirectTo} /> : null}
                {personaGroups.map((g) => (
                  <fieldset key={g.label} className="tw-persona__group">
                    <legend>{g.label}</legend>
                    {g.personas.map((p) => (
                      <button
                        key={p.id}
                        type="submit"
                        name="userId"
                        value={p.id}
                        className="tw-persona__option"
                        aria-current={p.id === currentPersonaId ? "true" : undefined}
                      >
                        <span className="tw-persona__name">{p.name}</span>
                        <span className="tw-persona__meta">{[p.title, p.organizationName, p.unitName].filter(Boolean).join(" · ")}</span>
                      </button>
                    ))}
                  </fieldset>
                ))}
              </form>
            </details>
          ) : null}
        </div>
      </div>
    </div>
  );
}
