import type { DistributionCenter } from "./types";

/**
 * Demo routing rule: Mountain and Pacific states (plus Alaska and Hawaii)
 * ship from the West DC in Colorado; every other state ships from the East DC
 * in New York. In VTEX this is modeled with two docks/warehouses and shipping
 * policies by ZIP range; the checkout simulation returns the chosen one.
 */
export const WEST_STATES = new Set([
  "AK", "AZ", "CA", "CO", "HI", "ID", "MT", "NM", "NV", "OR", "UT", "WA", "WY",
]);

const US_STATES = new Set([
  "AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "DC", "FL", "GA", "HI", "ID", "IL", "IN", "IA", "KS",
  "KY", "LA", "ME", "MD", "MA", "MI", "MN", "MS", "MO", "MT", "NE", "NV", "NH", "NJ", "NM", "NY", "NC",
  "ND", "OH", "OK", "OR", "PA", "RI", "SC", "SD", "TN", "TX", "UT", "VT", "VA", "WA", "WV", "WI", "WY",
]);

export type Region = "East" | "West";

/** Region for a state code (case-insensitive). Returns null for unknown codes. */
export function regionForState(state: string): Region | null {
  const code = state.trim().toUpperCase();
  if (!US_STATES.has(code)) return null;
  return WEST_STATES.has(code) ? "West" : "East";
}

/**
 * Region for a 5-digit ZIP by its first digit (USPS national areas):
 * 8 (Mountain) and 9 (Pacific, AK, HI) go West, 0-7 go East.
 * Coarse on purpose: a state, when known, takes precedence.
 */
export function regionForZip(zip: string): Region | null {
  const m = zip.trim().match(/^(\d)\d{4}(-\d{4})?$/);
  if (!m) return null;
  return m[1] === "8" || m[1] === "9" ? "West" : "East";
}

/** True when the ZIP's first five digits fall inside the inclusive range. */
export function zipInRange(zip: string, range: [string, string]): boolean {
  const z = zip.trim().slice(0, 5);
  if (!/^\d{5}$/.test(z)) return false;
  return z >= range[0] && z <= range[1];
}

/**
 * Picks the DC for a ship-to address. When the DCs declare ZIP ranges (as the
 * VTEX shipping policies do), the ZIP decides; otherwise the state's region,
 * then the ZIP's first digit.
 */
export function routeToDc(
  dcs: DistributionCenter[],
  location: { state?: string; zip?: string },
): { dc: DistributionCenter; region: Region; basis: "state" | "zip" | "zip-range" } | null {
  if (location.zip) {
    const ranged = dcs.find((d) => d.zipRange && zipInRange(location.zip!, d.zipRange));
    if (ranged) return { dc: ranged, region: ranged.serves, basis: "zip-range" };
  }
  const byState = location.state ? regionForState(location.state) : null;
  const region = byState ?? (location.zip ? regionForZip(location.zip) : null);
  if (!region) return null;
  const dc = dcs.find((d) => d.serves === region);
  return dc ? { dc, region, basis: byState ? "state" : "zip" } : null;
}
