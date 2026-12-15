import { parse, validate } from "graphql";
import { describe, expect, it } from "vitest";

import * as ops from "./operations";
import { getSchema } from "./schema";

const documents = Object.entries(ops).filter(([, v]) => typeof v === "string") as [string, string][];

describe("UI operations", () => {
  it("exports operations", () => expect(documents.length).toBeGreaterThan(25));
  it.each(documents)("%s is valid against the schema", (_name, doc) => {
    const errors = validate(getSchema(), parse(doc));
    expect(errors.map((e) => e.message)).toEqual([]);
  });
});
