import type { NextRequest } from "next/server";
import { guardApi } from "@/lib/auth";
import { serverError } from "@/lib/api";
import { ORDER_STATUS_LABEL, PAYMENT_METHOD_LABEL, PAYMENT_STATUS_LABEL } from "@/lib/constants";
import { TIME_ZONE } from "@/lib/format";
import { orderWhere, parseOrderFilters } from "@/lib/orders";
import { prisma } from "@/lib/prisma";

const MAX_ROWS = 10_000;

/** Quotes a CSV cell and neutralises spreadsheet formula injection (=, +, -, @ prefixes). */
function cell(v: string | number | null | undefined): string {
  let s = v == null ? "" : String(v);
  if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",\r\n]/.test(s) || s !== s.trim() ? `"${s.replace(/"/g, '""')}"` : s;
}

const istStamp = (d: Date) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  })
    .format(d)
    .replace(",", "");

/** GET /api/orders/export?month=2026-12&status=…&payment=…&q=… — CSV of the filtered orders. */
export async function GET(request: NextRequest) {
  const denied = await guardApi();
  if (denied) return denied;

  const filters = parseOrderFilters(Object.fromEntries(request.nextUrl.searchParams));
  try {
    const orders = await prisma.order.findMany({
      where: orderWhere(filters),
      orderBy: { createdAt: "asc" },
      take: MAX_ROWS,
      include: { items: { orderBy: { id: "asc" }, select: { productName: true, variantName: true, quantity: true, unitPrice: true } } },
    });

    const header = [
      "Order Number", "Date (IST)", "Order Status", "Payment Method", "Payment Status", "Payment Reference",
      "Transaction ID", "Customer Name", "Email", "Phone", "Address", "City", "State", "Pincode",
      "Items", "Units", "Subtotal (INR)", "Discount (INR)", "Coupon", "Shipping (INR)", "COD Fee (INR)", "Total (INR)",
    ];
    const lines = orders.map((o) =>
      [
        o.orderNumber,
        istStamp(o.createdAt),
        ORDER_STATUS_LABEL[o.orderStatus],
        PAYMENT_METHOD_LABEL[o.paymentMethod],
        PAYMENT_STATUS_LABEL[o.paymentStatus],
        o.paymentRef,
        o.transactionId,
        o.customerName,
        o.customerEmail,
        o.customerPhone,
        o.shippingAddress,
        o.city,
        o.state,
        o.pincode,
        o.items.map((i) => `${i.quantity} × ${i.productName} (${i.variantName}) @ ${i.unitPrice}`).join("; "),
        o.items.reduce((n, i) => n + i.quantity, 0),
        o.subtotal,
        o.discountAmount,
        o.couponCode,
        o.shippingFee,
        o.codFee,
        o.totalAmount,
      ]
        .map(cell)
        .join(","),
    );

    // BOM so Excel opens ₹ and non-ASCII names correctly.
    const csv = "﻿" + [header.map(cell).join(","), ...lines].join("\r\n") + "\r\n";
    const name = `oli-orders-${filters.month || "all-time"}${filters.status !== "ALL" ? "-" + filters.status.toLowerCase() : ""}.csv`;
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${name}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    return serverError(err, "GET /api/orders/export");
  }
}
