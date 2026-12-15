// Downloadable CSV template for quick order uploads.
export function GET() {
  const body = [
    "sku,quantity",
    "TW-HAR-BLK-W9M8,24",
    "TW-HAR-BLK-W10M9,24",
    "TW-HAR-NVY-W10M9,12",
    "TW-DUN-SND-W10M9,12",
    "TW-TOW-CRL-OS,6",
  ].join("\n");
  return new Response(body + "\n", {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="tidewalk-quick-order-template.csv"',
    },
  });
}
