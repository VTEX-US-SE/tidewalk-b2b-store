import { describe, expect, it, vi } from "vitest";

vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined, set: () => undefined, delete: () => undefined }) }));

import type { Me, Organization } from "./bff/contract";
import { permissionsFrom, sessionFromMe } from "./session";

const unit = { id: "u-store", name: "Store 12", parentId: "u-hq", type: "Buyer Org", kind: "Store" as const, path: ["Org", "HQ", "Store 12"] };
const me = (over: Partial<Me> = {}): Me => ({
  user: { id: "1", login: "buyer1", name: "Buyer One", email: "b@example.com" },
  roles: ["Buyer"],
  resources: ["PlaceOrders"],
  kind: "buyer",
  orgUnit: unit,
  costCenter: null,
  organization: { id: "org-1", name: "Org" },
  contractId: "c-1",
  priceTable: "tw-grocery",
  tradePolicy: "1",
  salesRep: null,
  salesTeam: null,
  actingAs: null,
  ...over,
});

describe("permissionsFrom", () => {
  it("treats a sales rep by kind, not by role names", () => {
    expect(permissionsFrom(me({ kind: "sales-rep", roles: ["Buyer", "Contract Manager"], organization: null })).sell).toBe(true);
    expect(permissionsFrom(me({ roles: ["Sales Manager"] })).sell).toBe(false);
  });
  it("shows approve only with an approver role or resource", () => {
    expect(permissionsFrom(me()).approve).toBe(false);
    expect(permissionsFrom(me({ roles: ["Order Approver"] })).approve).toBe(true);
  });
});

describe("sessionFromMe", () => {
  it("reads the unit's address, cost centers and approval limit from the organization", () => {
    const org: Organization = {
      id: "org-1", name: "Org", contractId: "c-1", customerClass: "Grocery", region: "West", distributionCenterId: "dc-co", salesRep: null,
      units: [{ ...unit, address: { id: "a", name: "Store", street: "1 Main", city: "Denver", state: "CO", zip: "80202", country: "USA" }, costCenters: [{ id: "cc", code: "CC-1", name: "Summer" }], approvalLimitCents: 500000, discountLimitPct: 10 }],
    };
    const s = sessionFromMe(me(), null, "t", null, org);
    expect(s.context?.unit.address.zip).toBe("80202");
    expect(s.context?.unit.costCenters).toHaveLength(1);
    expect(s.context?.unit.approvalLimit).toBe(5000);
    expect(s.context?.organization.region).toBe("West");
    expect(s.context?.priceList.name).toBe("tw-grocery");
  });
  it("has no buyer context for a rep who is not acting for a customer", () => {
    const s = sessionFromMe(me({ kind: "sales-rep", organization: null, orgUnit: null }), null, "t", null);
    expect(s.context).toBeNull();
    expect(s.can.sell).toBe(true);
  });
});
