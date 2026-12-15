export interface ParsedRow {
  line: number;
  sku: string;
  quantity: number;
}

export interface ParseError {
  line: number;
  raw: string;
  message: string;
}

export interface ParseResult {
  rows: ParsedRow[];
  errors: ParseError[];
}

const HEADER = /^(sku|sku\s*id|item|ref(erence)?(\s*code)?)\s*[,;\t]\s*(qty|quantity)/i;

/**
 * Parses quick-order input: a CSV/TSV upload or text pasted from a
 * spreadsheet or email. Accepts "SKU,qty", "SKU;qty", "SKU<tab>qty" and
 * "SKU qty" (or "SKU x qty"). A header row is skipped. Duplicate SKUs are
 * merged by summing quantities, keeping the first line number.
 */
export function parseQuickOrder(input: string): ParseResult {
  const rows: ParsedRow[] = [];
  const errors: ParseError[] = [];
  const bySku = new Map<string, ParsedRow>();

  const lines = input.replace(/^﻿/, "").split(/\r?\n/);
  lines.forEach((raw, i) => {
    const lineNo = i + 1;
    const text = raw.trim();
    if (!text || text.startsWith("#")) return;
    if (i === 0 && HEADER.test(text)) return;

    const parts = splitLine(text);
    if (!parts) {
      errors.push({ line: lineNo, raw, message: "Expected a SKU and a quantity" });
      return;
    }
    const [skuRaw, qtyRaw] = parts;
    const sku = skuRaw.replace(/^"|"$/g, "").trim().toUpperCase();
    const qtyText = qtyRaw.replace(/^"|"$/g, "").trim();
    if (!/^\d+$/.test(qtyText)) {
      errors.push({ line: lineNo, raw, message: `Quantity "${qtyText}" is not a whole number` });
      return;
    }
    const quantity = Number(qtyText);
    if (quantity <= 0) {
      errors.push({ line: lineNo, raw, message: "Quantity must be greater than zero" });
      return;
    }
    if (!/^[A-Z0-9][A-Z0-9._-]*$/.test(sku)) {
      errors.push({ line: lineNo, raw, message: `"${sku}" is not a valid SKU` });
      return;
    }
    const existing = bySku.get(sku);
    if (existing) existing.quantity += quantity;
    else {
      const row = { line: lineNo, sku, quantity };
      bySku.set(sku, row);
      rows.push(row);
    }
  });

  return { rows, errors };
}

function splitLine(text: string): [string, string] | null {
  for (const sep of [",", ";", "\t"]) {
    if (text.includes(sep)) {
      const cells = text.split(sep).map((c) => c.trim());
      const nonEmpty = cells.filter(Boolean);
      return nonEmpty.length >= 2 ? [nonEmpty[0], nonEmpty[1]] : null;
    }
  }
  const m = text.match(/^(\S+)\s+(?:x\s*)?(\S+)$/i);
  return m ? [m[1], m[2]] : null;
}
