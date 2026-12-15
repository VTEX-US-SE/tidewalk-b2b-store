import { describe, expect, it } from "vitest";
import { parseQuickOrder } from "./quick-order";

describe("quick order parsing", () => {
  it("parses CSV with a header, merging duplicates", () => {
    const r = parseQuickOrder("sku,qty\nTW-HAR-BLK-M9,24\nTW-HAR-BLK-M9,12\ntw-dun-snd-m10,6\n");
    expect(r.errors).toEqual([]);
    expect(r.rows).toEqual([
      { line: 2, sku: "TW-HAR-BLK-M9", quantity: 36 },
      { line: 4, sku: "TW-DUN-SND-M10", quantity: 6 },
    ]);
  });

  it("parses pasted text with tabs, semicolons, spaces and 'x'", () => {
    const r = parseQuickOrder("A-1\t5\nB-2;7\nC-3 9\nD-4 x 2");
    expect(r.rows.map((x) => [x.sku, x.quantity])).toEqual([["A-1", 5], ["B-2", 7], ["C-3", 9], ["D-4", 2]]);
  });

  it("reports bad rows with line numbers and keeps good ones", () => {
    const r = parseQuickOrder("A-1,5\nB-2,two\nC-3,0\njust-a-sku\n\n# comment\nD-4,1.5");
    expect(r.rows).toHaveLength(1);
    expect(r.errors.map((e) => e.line)).toEqual([2, 3, 4, 7]);
  });

  it("handles quoted cells, BOM and CRLF", () => {
    const r = parseQuickOrder('﻿"SKU","Quantity"\r\n"A-1","3"\r\n');
    expect(r.rows).toEqual([{ line: 2, sku: "A-1", quantity: 3 }]);
  });
});
