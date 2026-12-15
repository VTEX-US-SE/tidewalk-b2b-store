import "server-only";
import type { Quote } from "./domain/types";

/** @deprecated Quotes come from the BFF (listQuotes). Always []. */
export function visibleQuotes(session: unknown): Quote[] {
  void session;
  return [];
}
