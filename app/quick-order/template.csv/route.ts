// Downloadable CSV template for quick order uploads. Codes are resolved by the BFF against the buyer's contract.
export function GET() {
  return new Response(["sku,quantity", "<SKU or reference code>,12", "<SKU or reference code>,24"].join("\n") + "\n", {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="tidewalk-quick-order-template.csv"',
    },
  });
}
