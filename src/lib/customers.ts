import "server-only";
import { prisma } from "@/lib/prisma";

export type Customer = {
  key: string;
  name: string;
  email: string;
  phone: string;
  city: string;
  state: string;
  totalOrders: number;
  cancelledOrders: number;
  totalSpend: number;
  firstOrderAt: string;
  lastOrderAt: string;
  lastOrderNumber: string;
};

/**
 * Customers aren't a table in the shared schema — they're derived from orders, grouped by
 * email (case-insensitive). Contact details come from each customer's most recent order.
 * Spend excludes cancelled orders and failed payments.
 */
export async function listCustomers(): Promise<Customer[]> {
  const orders = await prisma.order.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      orderNumber: true,
      customerName: true,
      customerEmail: true,
      customerPhone: true,
      city: true,
      state: true,
      totalAmount: true,
      orderStatus: true,
      paymentStatus: true,
      createdAt: true,
    },
  });

  const byKey = new Map<string, Customer>();
  for (const o of orders) {
    const key = o.customerEmail.trim().toLowerCase() || `phone:${o.customerPhone}`;
    let c = byKey.get(key);
    if (!c) {
      // Orders are newest-first, so the first one seen supplies the latest contact details.
      c = {
        key,
        name: o.customerName,
        email: o.customerEmail,
        phone: o.customerPhone,
        city: o.city,
        state: o.state,
        totalOrders: 0,
        cancelledOrders: 0,
        totalSpend: 0,
        firstOrderAt: o.createdAt.toISOString(),
        lastOrderAt: o.createdAt.toISOString(),
        lastOrderNumber: o.orderNumber,
      };
      byKey.set(key, c);
    }
    c.totalOrders += 1;
    c.firstOrderAt = o.createdAt.toISOString();
    if (o.orderStatus === "CANCELLED") c.cancelledOrders += 1;
    else if (o.paymentStatus !== "FAILED") c.totalSpend += o.totalAmount;
  }
  return [...byKey.values()];
}
