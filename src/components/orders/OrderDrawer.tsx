"use client";

import { Ban, Copy, Mail, MapPin, PackageCheck, Phone, Truck } from "lucide-react";
import { useEffect, useState } from "react";
import { OrderStatusBadge, PaymentBadge } from "@/components/ui/Badges";
import { ConfirmDialog, Drawer } from "@/components/ui/Overlay";
import { JarGlyph } from "@/components/ui/PageHeader";
import { useToast } from "@/components/ui/Toast";
import { api, errorMessage, syncNote } from "@/components/ui/api";
import { PAYMENT_METHOD_LABEL } from "@/lib/constants";
import { formatDateTime, inr } from "@/lib/format";
import type { OrderAction, OrderDetail } from "@/lib/orders";

type Loaded = { id: string; order: OrderDetail | null; error: string | null };

export function OrderDrawer({ orderId, onClose, onChanged }: { orderId: string | null; onClose: () => void; onChanged: () => void }) {
  const toast = useToast();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [busy, setBusy] = useState<OrderAction | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);

  useEffect(() => {
    if (!orderId) return;
    let alive = true;
    api<{ order: OrderDetail }>(`/api/orders/${encodeURIComponent(orderId)}`)
      .then((r) => alive && setLoaded({ id: orderId, order: r.order, error: null }))
      .catch((err) => alive && setLoaded({ id: orderId, order: null, error: errorMessage(err) }));
    return () => {
      alive = false;
    };
  }, [orderId]);

  const current = loaded && loaded.id === orderId ? loaded : null;
  const order = current?.order ?? null;

  async function act(action: OrderAction) {
    if (!order) return;
    setBusy(action);
    try {
      const r = await api<{ order: OrderDetail; restocked: boolean; storefrontSynced: boolean | null }>(`/api/orders/${order.id}`, {
        method: "PATCH",
        body: { action },
      });
      setLoaded({ id: order.id, order: r.order, error: null });
      const msg =
        action === "ship"
          ? `${order.orderNumber} marked as shipped.`
          : action === "deliver"
            ? `${order.orderNumber} marked as delivered.`
            : `${order.orderNumber} cancelled. Stock returned to inventory.${syncNote(r.storefrontSynced)}`;
      toast.show(msg, r.storefrontSynced === false ? "warning" : "success");
      onChanged();
    } catch (err) {
      toast.show(errorMessage(err), "error");
    } finally {
      setBusy(null);
      setConfirmCancel(false);
    }
  }

  const copy = (text: string, what: string) =>
    navigator.clipboard?.writeText(text).then(
      () => toast.show(`${what} copied.`),
      () => toast.show("Couldn’t copy to clipboard.", "error"),
    );

  const status = order?.orderStatus;
  const canShip = status === "PROCESSING";
  const canDeliver = status === "PROCESSING" || status === "SHIPPED";
  const canCancel = status === "PROCESSING" || status === "SHIPPED";
  const units = order?.items.reduce((n, i) => n + i.quantity, 0) ?? 0;

  return (
    <>
      <Drawer
        open={!!orderId}
        onClose={onClose}
        title={order ? order.orderNumber : "Order"}
        subtitle={
          order && (
            <span className="flex flex-wrap items-center gap-2">
              <OrderStatusBadge status={order.orderStatus} />
              <PaymentBadge status={order.paymentStatus} />
              <span>{formatDateTime(order.createdAt)}</span>
            </span>
          )
        }
        footer={
          order && (canShip || canDeliver || canCancel) ? (
            <>
              {canShip && (
                <button className="btn btn-primary" onClick={() => act("ship")} disabled={!!busy}>
                  {busy === "ship" ? <span className="spinner" /> : <Truck className="size-4" />} Mark as shipped
                </button>
              )}
              {canDeliver && (
                <button className={`btn ${canShip ? "btn-outline" : "btn-primary"}`} onClick={() => act("deliver")} disabled={!!busy}>
                  {busy === "deliver" ? <span className="spinner" /> : <PackageCheck className="size-4" />} Mark as delivered
                </button>
              )}
              {canCancel && (
                <button className="btn btn-danger ml-auto" onClick={() => setConfirmCancel(true)} disabled={!!busy}>
                  <Ban className="size-4" /> Cancel order
                </button>
              )}
            </>
          ) : order ? (
            <p className="text-sm text-muted">
              {order.orderStatus === "CANCELLED" ? "This order was cancelled; its jars were returned to stock." : "This order has been delivered."}
            </p>
          ) : null
        }
      >
        {!current && (
          <div className="space-y-4" aria-busy>
            {[80, 140, 200, 120].map((h) => (
              <div key={h} className="skeleton" style={{ height: h }} />
            ))}
          </div>
        )}
        {current?.error && <p className="rounded-lg bg-danger-bg p-4 text-sm text-danger">{current.error}</p>}
        {order && (
          <div className="space-y-6 text-sm">
            <section>
              <h3 className="eyebrow mb-2">Customer</h3>
              <div className="rounded-xl border border-line bg-white p-4">
                <p className="font-serif text-xl text-crimson-deep">{order.customerName}</p>
                <ul className="mt-2 space-y-1.5 text-ink">
                  <li className="flex items-center gap-2">
                    <Phone className="size-3.5 text-gold-ink" aria-hidden />
                    <a href={`tel:+91${order.customerPhone}`} className="hover:text-crimson">+91 {order.customerPhone}</a>
                    <button className="text-muted hover:text-crimson" onClick={() => copy(order.customerPhone, "Phone number")} aria-label="Copy phone">
                      <Copy className="size-3.5" />
                    </button>
                  </li>
                  <li className="flex items-center gap-2">
                    <Mail className="size-3.5 text-gold-ink" aria-hidden />
                    <a href={`mailto:${order.customerEmail}`} className="break-all hover:text-crimson">{order.customerEmail}</a>
                  </li>
                </ul>
              </div>
            </section>

            <section>
              <h3 className="eyebrow mb-2">Ship to</h3>
              <div className="flex gap-3 rounded-xl border border-line bg-white p-4">
                <MapPin className="mt-0.5 size-4 shrink-0 text-gold-ink" aria-hidden />
                <address className="flex-1 not-italic leading-relaxed">
                  {order.customerName}
                  <br />
                  {order.shippingAddress}
                  <br />
                  {order.city}, {order.state} — {order.pincode}
                </address>
                <button
                  className="self-start text-muted hover:text-crimson"
                  onClick={() => copy(`${order.customerName}\n${order.shippingAddress}\n${order.city}, ${order.state} - ${order.pincode}\n+91 ${order.customerPhone}`, "Address")}
                  aria-label="Copy address"
                >
                  <Copy className="size-4" />
                </button>
              </div>
            </section>

            <section>
              <h3 className="eyebrow mb-2">Candles · {units} {units === 1 ? "jar" : "jars"}</h3>
              <ul className="divide-y divide-line rounded-xl border border-line bg-white">
                {order.items.map((i) => (
                  <li key={i.id} className="flex items-center gap-3 p-3">
                    <JarGlyph jarColor={i.jarColor} waxColor={i.waxColor} />
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">{i.productName}</p>
                      <p className="text-xs text-muted">
                        {i.variantName.split(" · ")[0]} jar · {i.jarSize} · SKU {i.sku}
                      </p>
                      <p className="text-xs text-muted">{i.currentStock} left in stock now</p>
                    </div>
                    <div className="text-right tabular-nums">
                      <p className="font-medium">{inr(i.unitPrice * i.quantity)}</p>
                      <p className="text-xs text-muted">
                        {i.quantity} × {inr(i.unitPrice)}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </section>

            <section className="grid gap-4 sm:grid-cols-2">
              <div>
                <h3 className="eyebrow mb-2">Payment</h3>
                <dl className="space-y-1.5 rounded-xl border border-line bg-white p-4">
                  <div className="flex justify-between gap-2"><dt className="text-muted">Method</dt><dd>{PAYMENT_METHOD_LABEL[order.paymentMethod]}</dd></div>
                  <div className="flex justify-between gap-2"><dt className="text-muted">Status</dt><dd><PaymentBadge status={order.paymentStatus} /></dd></div>
                  {order.paymentRef && <div className="flex justify-between gap-2"><dt className="text-muted">{order.paymentMethod === "UPI" ? "UPI ID" : "Reference"}</dt><dd className="break-all text-right">{order.paymentRef}</dd></div>}
                  {order.transactionId && <div className="flex justify-between gap-2"><dt className="text-muted">Txn ID</dt><dd className="font-mono text-xs">{order.transactionId}</dd></div>}
                </dl>
              </div>
              <div>
                <h3 className="eyebrow mb-2">Summary</h3>
                <dl className="space-y-1.5 rounded-xl border border-line bg-white p-4 tabular-nums">
                  <div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd>{inr(order.subtotal)}</dd></div>
                  {order.discountAmount > 0 && (
                    <div className="flex justify-between"><dt className="text-muted">Discount{order.couponCode ? ` (${order.couponCode})` : ""}</dt><dd>−{inr(order.discountAmount)}</dd></div>
                  )}
                  <div className="flex justify-between"><dt className="text-muted">Shipping</dt><dd>{order.shippingFee ? inr(order.shippingFee) : "Free"}</dd></div>
                  {order.codFee > 0 && <div className="flex justify-between"><dt className="text-muted">COD fee</dt><dd>{inr(order.codFee)}</dd></div>}
                  <div className="flex justify-between border-t border-line pt-1.5 font-semibold text-crimson-deep"><dt>Total</dt><dd>{inr(order.totalAmount)}</dd></div>
                </dl>
              </div>
            </section>
            <p className="text-xs text-muted">Last updated {formatDateTime(order.updatedAt)}</p>
          </div>
        )}
      </Drawer>

      <ConfirmDialog
        open={confirmCancel}
        title="Cancel this order?"
        danger
        busy={busy === "cancel"}
        confirmLabel="Cancel order"
        onClose={() => setConfirmCancel(false)}
        onConfirm={() => act("cancel")}
        message={
          <>
            <p>
              <b>{order?.orderNumber}</b> will be marked as cancelled and its {units} {units === 1 ? "jar" : "jars"} returned to stock, so they become available on the storefront again.
            </p>
            {order?.paymentStatus === "PAID" && (
              <p className="mt-3 rounded-lg bg-warning-bg p-3 text-warning">
                This order was paid by {PAYMENT_METHOD_LABEL[order.paymentMethod]} ({inr(order.totalAmount)}). Refund the customer from your payment account; the portal doesn’t move money.
              </p>
            )}
          </>
        }
      />
    </>
  );
}
