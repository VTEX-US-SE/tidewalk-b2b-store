#!/usr/bin/env node
// Installs the Master Data v2 schema used for saved carts on the VTEX account.
// Writes to the account: run it deliberately, once per account (it is idempotent).
//
//   node --env-file=.env.local scripts/setup-masterdata.mjs          # dry run
//   node --env-file=.env.local scripts/setup-masterdata.mjs --apply  # PUT the schema
//
// Needs VTEX_ACCOUNT, VTEX_APP_KEY, VTEX_APP_TOKEN with Dynamic Storage "Edit schema" access.
import { readFile } from "node:fs/promises";

const ENTITY = "tidewalk_savedCart";
const SCHEMA = "v1";
const { VTEX_ACCOUNT, VTEX_ENVIRONMENT = "vtexcommercestable", VTEX_APP_KEY, VTEX_APP_TOKEN } = process.env;

if (!VTEX_ACCOUNT || !VTEX_APP_KEY || !VTEX_APP_TOKEN) {
  console.error("Set VTEX_ACCOUNT, VTEX_APP_KEY and VTEX_APP_TOKEN (e.g. node --env-file=.env.local ...)");
  process.exit(1);
}

const schema = JSON.parse(await readFile(new URL("../lib/vtex/saved-cart.schema.json", import.meta.url), "utf8"));
const url = `https://${VTEX_ACCOUNT}.${VTEX_ENVIRONMENT}.com.br/api/dataentities/${ENTITY}/schemas/${SCHEMA}`;

if (!process.argv.includes("--apply")) {
  console.log(`Dry run. Would PUT ${url}\n${JSON.stringify(schema, null, 2)}\nRe-run with --apply to install.`);
  process.exit(0);
}

const res = await fetch(url, {
  method: "PUT",
  headers: {
    "Content-Type": "application/json",
    Accept: "application/json",
    "X-VTEX-API-AppKey": VTEX_APP_KEY,
    "X-VTEX-API-AppToken": VTEX_APP_TOKEN,
  },
  body: JSON.stringify(schema),
});
console.log(`${res.status} ${res.statusText}`);
if (!res.ok) {
  console.error(await res.text());
  process.exit(1);
}
console.log(`Schema ${ENTITY}/${SCHEMA} installed on ${VTEX_ACCOUNT}.`);
