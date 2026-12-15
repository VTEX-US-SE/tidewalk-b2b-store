// Downloadable quick-order template. Lines: SKU id or reference code, quantity.
export function GET() {
  const body = "sku,quantity\n31,12\n32,12\n33,24\n";
  return new Response(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="tidewalk-quick-order-template.csv"',
      "Cache-Control": "public, max-age=86400",
    },
  });
}
