import { catalogProducts } from "@/lib/mock/catalog";

// Downloadable CSV template for quick order uploads, filled with real SKU codes of the active catalog.
export function GET() {
  const skus = catalogProducts().products.filter((p) => !p.isNew).flatMap((p) => p.skus.slice(0, 2).map((s) => [s.id, p.casePack]));
  const rows = skus.slice(0, 6).map(([id, pack]) => `${id},${Number(pack) * 2}`);
  return new Response(["sku,quantity", ...rows].join("\n") + "\n", {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="tidewalk-quick-order-template.csv"',
    },
  });
}
