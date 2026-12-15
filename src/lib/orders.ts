import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import {
  ORDER_STATUSES,
  PAYMENT_STATUSES,
  type OrderStatus,
  type PaymentMethod,
  type PaymentStatus,
} from "@/lib/constants";
import { monthRange } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { applyStockOps } from "@/lib/stock";

export type OrderFilters = {
  status: OrderStatus | "ALL";
  payment: PaymentStatus | "ALL";
  q: string;
  /** "YYYY-MM" (IST calendar month) or "" for all time */
  month: string;
};

const pick = <T extends string>(value: string | string[] | undefined, allowed: readonly T[]): T | "ALL" => {
  const v = (Array.isArray(value) ? value[0] : value)?.toUpperCase();
  return allowed.includes(v as T) ? (v as T) : "ALL";
};
const first = (v: string | string[] | undefined | null) => (Array.isArray(v) ? v[0] : v) ?? "";

export function parseOrderFilters(params: Record<string, string | string[] | undefined>): OrderFilters {
  const month = first(params.month);
  return {
    status: pick(params.status, ORDER_STATUSES),
    payment: pick(params.payment, PAYMENT_STATUSES),
    q: first(params.q).trim().slice(0, 80),
    month: monthRange(month) ? month : "",
  };
}

export function orderWhere(f: OrderFilters): Prisma.OrderWhereInput {
  const where: Prisma.OrderWhereInput = {};
  if (f.status !== "ALL") where.orderStatus = f.status;
  if (f.payment !== "ALL") where.paymentStatus = f.payment;
  const range = monthRange(f.month);
  if (range) where.createdAt = { gte: range.start, lt: range.end };
  if (f.q) {
    const digits = f.q.replace(/\D/g, "");
    where.OR = [
      { orderNumber: { contains: f.q, mode: "insensitive" } },
      { customerName: { contains: f.q, mode: "insensitive" } },
      { customerEmail: { contains: f.q, mode: "insensitive" } },
      ...(digits.length >= 3 ? [{ customerPhone: { contains: digits } }] : []),
    ];
  }
  return where;
}

export type OrderRow = {
  id: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  city: string;
  totalAmount: number;
  itemCount: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  createdAt: string;
};

export const ORDERS_PAGE_SIZE = 25;

export async function listOrders(f: OrderFilters, page: number) {
  const where = orderWhere(f);
  const [rows, total] = await Promise.all([
    prisma.order.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * ORDERS_PAGE_SIZE,
      take: ORDERS_PAGE_SIZE,
      select: {
        id: true,
        orderNumber: true,
        customerName: true,
        customerPhone: true,
        city: true,
        totalAmount: true,
        paymentMethod: true,
        paymentStatus: true,
        orderStatus: true,
        createdAt: true,
        items: { select: { quantity: true } },
      },
    }),
    prisma.order.count({ where }),
  ]);
  const orders: OrderRow[] = rows.map(({ items, createdAt, ...o }) => ({
    ...o,
    itemCount: items.reduce((n, i) => n + i.quantity, 0),
    createdAt: createdAt.toISOString(),
  }));
  return { orders, total, pages: Math.max(1, Math.ceil(total / ORDERS_PAGE_SIZE)) };
}

export type OrderDetail = {
  id: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  city: string;
  state: string;
  pincode: string;
  subtotal: number;
  discountAmount: number;
  couponCode: string | null;
  shippingFee: number;
  codFee: number;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  paymentRef: string | null;
  transactionId: string | null;
  orderStatus: OrderStatus;
  createdAt: string;
  updatedAt: string;
  items: {
    id: string;
    productName: string;
    variantName: string;
    jarSize: string;
    sku: string;
    quantity: number;
    unitPrice: number;
    currentStock: number;
    jarColor: string;
    waxColor: string;
  }[];
};

export async function getOrderDetail(id: string): Promise<OrderDetail | null> {
  const o = await prisma.order.findUnique({
    where: { id },
    include: {
      items: {
        orderBy: { id: "asc" },
        include: {
          variant: { select: { jarSize: true, sku: true, stockCount: true } },
          product: { select: { jarColor: true, waxColor: true } },
        },
      },
    },
  });
  if (!o) return null;
  return {
    id: o.id,
    orderNumber: o.orderNumber,
    customerName: o.customerName,
    customerEmail: o.customerEmail,
    customerPhone: o.customerPhone,
    shippingAddress: o.shippingAddress,
    city: o.city,
    state: o.state,
    pincode: o.pincode,
    subtotal: o.subtotal,
    discountAmount: o.discountAmount,
    couponCode: o.couponCode,
    shippingFee: o.shippingFee,
    codFee: o.codFee,
    totalAmount: o.totalAmount,
    paymentMethod: o.paymentMethod,
    paymentStatus: o.paymentStatus,
    paymentRef: o.paymentRef,
    transactionId: o.transactionId,
    orderStatus: o.orderStatus,
    createdAt: o.createdAt.toISOString(),
    updatedAt: o.updatedAt.toISOString(),
    items: o.items.map((i) => ({
      id: i.id,
      productName: i.productName,
      variantName: i.variantName,
      jarSize: i.variant.jarSize,
      sku: i.variant.sku,
      quantity: i.quantity,
      unitPrice: i.unitPrice,
      currentStock: i.variant.stockCount,
      jarColor: i.product.jarColor,
      waxColor: i.product.waxColor,
    })),
  };
}

export class OrderActionError extends Error {
  constructor(
    message: string,
    public readonly status = 409,
  ) {
    super(message);
    this.name = "OrderActionError";
  }
}

export type OrderAction = "ship" | "deliver" | "cancel";

const ALLOWED_FROM: Record<OrderAction, OrderStatus[]> = {
  ship: ["PROCESSING"],
  deliver: ["PROCESSING", "SHIPPED"],
  cancel: ["PROCESSING", "SHIPPED"],
};
const TARGET: Record<OrderAction, OrderStatus> = { ship: "SHIPPED", deliver: "DELIVERED", cancel: "CANCELLED" };

/**
 * Moves an order through its lifecycle. The status change is a conditional update, so two
 * admins clicking at once can't cancel (and restock) the same order twice.
 * Cancelling returns every ordered jar to stock in the same transaction.
 * Delivering a Cash-on-Delivery order marks its payment as collected.
 */
export async function applyOrderAction(id: string, action: OrderAction): Promise<{ restocked: boolean }> {
  return prisma.$transaction(
    async (tx) => {
      const order = await tx.order.findUnique({
        where: { id },
        select: { orderStatus: true, paymentMethod: true, paymentStatus: true, items: { select: { variantId: true, quantity: true } } },
      });
      if (!order) throw new OrderActionError("Order not found.", 404);

      const from = ALLOWED_FROM[action];
      if (!from.includes(order.orderStatus)) {
        throw new OrderActionError(`A ${order.orderStatus.toLowerCase()} order can't be marked as ${TARGET[action].toLowerCase()}.`);
      }

      const data: Prisma.OrderUpdateManyMutationInput = { orderStatus: TARGET[action] };
      if (action === "deliver" && order.paymentMethod === "COD" && order.paymentStatus === "PENDING") {
        data.paymentStatus = "PAID";
      }
      const res = await tx.order.updateMany({ where: { id, orderStatus: { in: from } }, data });
      if (res.count !== 1) throw new OrderActionError("This order was just updated by someone else. Refresh and try again.");

      if (action !== "cancel") return { restocked: false };

      // Merge lines per jar, then put the stock back.
      const qty = new Map<string, number>();
      for (const i of order.items) qty.set(i.variantId, (qty.get(i.variantId) ?? 0) + i.quantity);
      if (qty.size) await applyStockOps(tx, [...qty].map(([variantId, delta]) => ({ variantId, delta })));
      return { restocked: qty.size > 0 };
    },
    { maxWait: 5000, timeout: 15000 },
  );
}
