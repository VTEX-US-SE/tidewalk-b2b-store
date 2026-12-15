import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { AccountShell } from "@/components/store/account/AccountShell";
import { Breadcrumb, Card, PageSkeleton, Pill, statusTone } from "@/components/store/ui";
import { ORDER_DETAIL_QUERY, orderStatusLabel, type OrderDetail } from "@/lib/store/orders";
import { formatCents, formatDate } from "@/lib/store/product";
import { gqlOrNull, requireViewer } from "@/lib/store/server";

import { ApprovalActions } from "./ApprovalActions";

export const metadata: Metadata = { title: "Order" };

export default function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <AccountShell>
      <Suspense fallback={<PageSkeleton />}>
        <Order params={params} />
      </Suspense>
    </AccountShell>
  );
}

async function Order({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireViewer(`/orders/${id}`);
  if (!/^[\w-]{5,40}$/.test(id)) notFound();
  const data = await gqlOrNull<{ userOrder: OrderDetail | null }>(ORDER_DETAIL_QUERY, { orderId: id }).catch(() => null);
  const o = data?.userOrder;
  if (!o) notFound();
  const a = o.shippingData?.address;
  const sla = o.shippingData?.logisticsInfo?.[0];
  const payments = (o.paymentData?.transactions ?? []).flatMap((t) => t.payments ?? []);
  const rule = o.ruleForAuthorization;
  const total = (o.totals ?? []).reduce((s, t) => s + t.value, 0);

  return (
    <>
      <Breadcrumb items={[{ label: "Orders", href: "/orders" }, { label: o.orderId }]} />
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <h1 className="font-display text-3xl text-ink">Order {o.orderId}</h1>
        <Pill tone={statusTone(o.status)}>{orderStatusLabel(o.status, o.statusDescription)}</Pill>
        <span className="text-sm text-muted">Placed {formatDate(o.creationDate)}</span>
      </div>
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <Card>
          <ul>
            {(o.items ?? []).map((i, k) => (
              <li key={`${i.id}-${k}`} className="flex items-center gap-4 border-b border-line p-4 last:border-0">
                <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-md bg-[#f4f1ea]">
                  {i.imageUrl && <Image src={i.imageUrl.replace(/^http:/, "https:")} alt="" fill sizes="64px" className="object-contain p-1" />}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-ink">{i.name}</p>
                  <p className="text-xs text-muted">
                    SKU {i.id}
                    {i.refId ? ` · Ref ${i.refId}` : ""} · {formatCents(i.sellingPrice)} / unit
                  </p>
                </div>
                <p className="text-sm text-muted">× {i.quantity}</p>
                <p className="w-24 text-right font-medium">{formatCents(i.sellingPrice * i.quantity)}</p>
              </li>
            ))}
          </ul>
        </Card>
        <div className="space-y-4">
          {o.canProcessOrderAuthorization && rule && (
            <Card className="border-amber bg-warning-bg/40 p-5">
              <p className="font-display text-lg text-ink">Your approval is needed</p>
              <p className="mt-1 mb-4 text-sm text-muted">Held by the buying policy “{rule.rule.name}”.</p>
              <ApprovalActions orderAuthorizationId={rule.orderAuthorizationId} ruleId={rule.rule.id} dimensionId={rule.dimensionId} />
            </Card>
          )}
          <Card className="p-5">
            <h2 className="font-display text-lg text-ink">Summary</h2>
            <dl className="mt-3 space-y-2 text-sm">
              {(o.totals ?? []).filter((t) => t.value !== 0).map((t) => (
                <div key={t.id} className="flex justify-between">
                  <dt className="text-muted">{t.name}</dt>
                  <dd>{formatCents(t.value)}</dd>
                </div>
              ))}
              <div className="flex justify-between border-t border-line pt-2 font-semibold text-ink">
                <dt>Total</dt>
                <dd>{formatCents(total)}</dd>
              </div>
            </dl>
          </Card>
          {a && (
            <Card className="p-5 text-sm">
              <h2 className="font-display text-lg text-ink">Delivery</h2>
              <p className="mt-2 text-body">
                {a.receiverName}
                <br />
                {a.street} {a.number} {a.complement}
                <br />
                {a.city}, {a.state} {a.postalCode}
              </p>
              {sla && (
                <p className="mt-2 text-muted">
                  {sla.selectedSla} · {sla.shippingEstimateDate ? `ETA ${formatDate(sla.shippingEstimateDate)}` : sla.shippingEstimate}
                </p>
              )}
            </Card>
          )}
          {payments.length > 0 && (
            <Card className="p-5 text-sm">
              <h2 className="font-display text-lg text-ink">Payment</h2>
              {payments.map((p, i) => (
                <p key={i} className="mt-2 flex justify-between">
                  <span>{p.paymentSystemName}</span>
                  <span>{p.value != null ? formatCents(p.value) : ""}</span>
                </p>
              ))}
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
