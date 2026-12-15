import "server-only";

import {
  accountingFields,
  addresses,
  budgets,
  buyingPolicies,
  orgUnits,
  roles,
  unwrapList,
  users,
} from "@/lib/vtex/clients/buyer-portal";
import { getContract, priceTablesOf } from "@/lib/vtex/clients/master-data";
import { toCents } from "@/lib/vtex/mappers";

import { getShopper, orgUnitOf, requireBuyer, safe, shopperAuth, type Ctx } from "./helpers";

// Organization data served by the Buyer Portal storefront BFF (as the shopper),
// plus the shopper's own contract read from Master Data (as the app, scoped to
// the contract id from the validated session).

async function contractView(contractId: string) {
  try {
    const c = await getContract(contractId);
    return {
      id: contractId,
      name: c.tradeName ?? c.corporateName ?? null,
      corporateName: c.corporateName ?? null,
      tradeName: c.tradeName ?? null,
      email: c.email ?? null,
      isActive: c.isActive !== false,
      priceTables: priceTablesOf(c),
      tradePolicy: c.tradePolicy ?? null,
    };
  } catch (err) {
    console.error("[b2b] contract lookup failed", (err as Error).message);
    return null;
  }
}

const splitPath = (s?: string) => (s ? s.split(/[/,]/).map((x) => x.trim()).filter(Boolean) : []);

export const organizationResolvers = {
  Query: {
    b2bSession: safe("b2bSession", async (_root, _args, ctx: Ctx) => {
      const shopper = await getShopper(ctx);
      const auth = shopperAuth(shopper);
      const unit = shopper.contractId ? await orgUnitOf(ctx, shopper) : null;
      const [contract, user] = await Promise.all([
        shopper.contractId ? contractView(shopper.contractId) : null,
        unit?.id
          ? users.get(auth, unit.id, shopper.userId).catch(() => null)
          : Promise.resolve(null),
      ]);
      return {
        userId: shopper.userId,
        email: shopper.email,
        name: user?.name ?? null,
        contractId: shopper.contractId,
        contract,
        orgUnit: unit
          ? { id: unit.id, name: unit.name, path: splitPath(unit.path?.names), pathIds: splitPath(unit.path?.ids) }
          : null,
        roles: user?.role ?? [],
        isRepresentative: shopper.isRepresentative,
      };
    }),

    b2bOrgUnitChildren: safe<{ orgUnitId?: string | null }, unknown>("b2bOrgUnitChildren", async (_r, args, ctx) => {
      const { shopper, orgUnitId } = await requireBuyer(ctx);
      // The BFF authorizes access to the requested unit for this shopper.
      const res = await orgUnits.children(shopperAuth(shopper), args.orgUnitId || orgUnitId);
      const list = Array.isArray(res) ? res : res?.orgUnit ?? [];
      return list.map((u) => ({
        id: u.id,
        name: u.name,
        isActive: u.isActive ?? null,
        childrenCount: u.totalChildrenQuantity ?? null,
      }));
    }),

    b2bUsers: safe<{ search?: string | null; page?: number | null }, unknown>("b2bUsers", async (_r, args, ctx) => {
      const { shopper, orgUnitId } = await requireBuyer(ctx);
      const res = await users.list(shopperAuth(shopper), orgUnitId, {
        search: args.search ?? undefined,
        page: args.page ?? undefined,
      });
      return {
        total: res?.total ?? 0,
        items: (res?.users ?? []).map((u) => ({
          id: u.userId,
          name: u.name,
          email: u.email ?? null,
          phone: u.phone ?? null,
          username: u.userName ?? u.login ?? null,
          roles: u.role ?? [],
          orgUnitId: u.orgUnit ?? null,
        })),
      };
    }),

    b2bRoles: safe("b2bRoles", async (_r, _a, ctx: Ctx) => {
      const { shopper, orgUnitId } = await requireBuyer(ctx);
      const res = await roles.list(shopperAuth(shopper), shopper.contractId, orgUnitId);
      return (res ?? []).map((r) => ({ id: r.roleId, name: r.roleName, isCustom: Boolean(r.isCustom) }));
    }),

    b2bAddresses: safe<{ search?: string | null }, unknown>("b2bAddresses", async (_r, args, ctx) => {
      const { shopper, orgUnitId } = await requireBuyer(ctx);
      const { items } = unwrapList(await addresses.list(shopperAuth(shopper), orgUnitId, shopper.contractId, args.search ?? ""));
      return items.map((a) => ({
        id: a.id,
        name: a.name,
        types: a.types ?? [],
        isActive: a.isActive !== false,
        isDefault: Boolean(a.isDefault),
        street: a.streetAddress ?? null,
        number: a.streetNumber ?? null,
        unit: a.unit ?? a.streetAddress2 ?? null,
        neighborhood: a.neighborhood ?? null,
        city: a.city ?? null,
        state: a.state ?? null,
        postalCode: a.zip ?? null,
        country: a.country ?? null,
      }));
    }),

    b2bBudgets: safe("b2bBudgets", async (_r, _a, ctx: Ctx) => {
      const { shopper, orgUnitId } = await requireBuyer(ctx);
      const { items } = unwrapList(await budgets.list(shopperAuth(shopper), shopper.contractId, orgUnitId));
      return items.map((b) => ({
        id: b.id,
        name: b.name,
        description: b.description ?? null,
        startDate: b.startDate ?? null,
        endDate: b.endDate ?? b.expirationDate ?? null,
        amountCents: toCents(b.amount),
        usedCents: toCents(b.totalUtilized),
        remainingCents: toCents(b.remaining),
      }));
    }),

    b2bBuyingPolicies: safe("b2bBuyingPolicies", async (_r, _a, ctx: Ctx) => {
      const { shopper, orgUnitId } = await requireBuyer(ctx);
      const { items } = unwrapList(await buyingPolicies.list(shopperAuth(shopper), shopper.contractId, orgUnitId));
      return items.map((p) => ({
        id: p.id,
        name: p.name,
        description: p.description ?? null,
        criteria: p.criteria ?? null,
        actionType: p.action?.type ?? null,
        actionLabel: p.action?.label ?? null,
      }));
    }),

    b2bAccountingFields: safe("b2bAccountingFields", async (_r, _a, ctx: Ctx) => {
      const { shopper, orgUnitId } = await requireBuyer(ctx);
      const auth = shopperAuth(shopper);
      const fields = (await accountingFields.list(auth, shopper.contractId, orgUnitId)) ?? [];
      return Promise.all(
        fields
          .filter((f) => f.enabled)
          .map(async (f) => {
            const { items } = unwrapList(
              await accountingFields.values(auth, shopper.contractId, orgUnitId, f.id).catch(() => []),
            );
            return {
              id: f.id,
              name: f.name,
              level: f.level,
              required: f.required,
              enabled: f.enabled,
              values: items.map((v) => ({
                id: v.id,
                value: v.value,
                description: v.description ?? null,
                isDefault: Boolean(v.isDefault),
              })),
            };
          }),
      );
    }),
  },
};
