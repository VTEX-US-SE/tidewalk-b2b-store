import type { Tone } from "./ui";

/** Pill color by VTEX order status (display only). */
export function statusTone(status: string): Tone {
  if (/cancel|deny|denied|reject/i.test(status)) return "red";
  if (/authoriz|approval|waiting/i.test(status)) return "amber";
  if (/invoic|ship/i.test(status)) return "tide";
  if (/deliver|complete/i.test(status)) return "green";
  return "blue";
}

/** Pill color by VTEX quote status. */
export function quoteTone(status: string): Tone {
  return ({ Draft: "gray", Requested: "amber", InReview: "blue", Reviewed: "tide", Declined: "red", Expired: "red", ConvertedToCart: "green" } as Record<string, Tone>)[status] ?? "gray";
}

export const QUOTE_LABELS: Record<string, string> = {
  Draft: "Draft",
  Requested: "Waiting for rep",
  InReview: "Rep reviewing",
  Reviewed: "Counter-offer",
  Declined: "Declined",
  Expired: "Expired",
  ConvertedToCart: "Accepted",
};
