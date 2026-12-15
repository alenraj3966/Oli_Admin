import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { LOW_STOCK_THRESHOLD, type OrderStatus, type PaymentStatus } from "@/lib/constants";
import { istMonthStart, istParts } from "@/lib/format";
import { prisma } from "@/lib/prisma";

/** Revenue counts orders that weren't cancelled and whose payment didn't fail (COD pending counts as booked). */
export const REVENUE_WHERE: Prisma.OrderWhereInput = {
  orderStatus: { not: "CANCELLED" },
  paymentStatus: { not: "FAILED" },
};

export type MonthPoint = { month: number; revenue: number; orders: number; cancelled: number; units: number };

export type DashboardData = {
  kpis: {
    revenue: number;
    orders: number;
    cancelledOrders: number;
    pendingToShip: number;
    lowStock: number;
    outOfStock: number;
  };
  years: number[];
  year: number;
  months: MonthPoint[];
  topByMonth: Record<number, { name: string; units: number; revenue: number }[]>;
  recentOrders: {
    id: string;
    orderNumber: string;
    customerName: string;
    city: string;
    totalAmount: number;
    orderStatus: OrderStatus;
    paymentStatus: PaymentStatus;
    createdAt: string;
  }[];
  lowStockVariants: {
    id: string;
    productName: string;
    label: string;
    jarSize: string;
    stockCount: number;
  }[];
};

export async function getDashboard(requestedYear: number | null): Promise<DashboardData> {
  const nowYear = istParts(new Date()).year;

  const [revenueAgg, orders, cancelledOrders, pendingToShip, lowStock, outOfStock, oldest] = await Promise.all([
    prisma.order.aggregate({ where: REVENUE_WHERE, _sum: { totalAmount: true } }),
    prisma.order.count(),
    prisma.order.count({ where: { orderStatus: "CANCELLED" } }),
    prisma.order.count({ where: { orderStatus: "PROCESSING" } }),
    prisma.productVariant.count({ where: { stockCount: { lte: LOW_STOCK_THRESHOLD }, product: { isArchived: false } } }),
    prisma.productVariant.count({ where: { stockCount: { lte: 0 }, product: { isArchived: false } } }),
    prisma.order.findFirst({ orderBy: { createdAt: "asc" }, select: { createdAt: true } }),
  ]);

  const firstYear = oldest ? istParts(oldest.createdAt).year : nowYear;
  const years: number[] = [];
  for (let y = nowYear; y >= Math.min(firstYear, nowYear); y--) years.push(y);
  const year = requestedYear && years.includes(requestedYear) ? requestedYear : nowYear;

  const [yearOrders, recent, lowVariants] = await Promise.all([
    prisma.order.findMany({
      where: { createdAt: { gte: istMonthStart(year, 1), lt: istMonthStart(year + 1, 1) } },
      select: {
        createdAt: true,
        totalAmount: true,
        orderStatus: true,
        paymentStatus: true,
        items: { select: { productName: true, quantity: true, unitPrice: true } },
      },
    }),
    prisma.order.findMany({
      orderBy: { createdAt: "desc" },
      take: 8,
      select: {
        id: true,
        orderNumber: true,
        customerName: true,
        city: true,
        totalAmount: true,
        orderStatus: true,
        paymentStatus: true,
        createdAt: true,
      },
    }),
    prisma.productVariant.findMany({
      where: { stockCount: { lte: LOW_STOCK_THRESHOLD }, product: { isArchived: false } },
      orderBy: [{ stockCount: "asc" }, { product: { name: "asc" } }],
      take: 8,
      select: { id: true, label: true, jarSize: true, stockCount: true, product: { select: { name: true } } },
    }),
  ]);

  const months: MonthPoint[] = Array.from({ length: 12 }, (_, i) => ({ month: i + 1, revenue: 0, orders: 0, cancelled: 0, units: 0 }));
  const top = new Map<number, Map<string, { units: number; revenue: number }>>();
  for (const o of yearOrders) {
    const m = istParts(o.createdAt).month;
    const point = months[m - 1];
    point.orders += 1;
    if (o.orderStatus === "CANCELLED") {
      point.cancelled += 1;
      continue;
    }
    if (o.paymentStatus === "FAILED") continue;
    point.revenue += o.totalAmount;
    const byName = top.get(m) ?? new Map();
    top.set(m, byName);
    for (const i of o.items) {
      point.units += i.quantity;
      const t = byName.get(i.productName) ?? { units: 0, revenue: 0 };
      t.units += i.quantity;
      t.revenue += i.quantity * i.unitPrice;
      byName.set(i.productName, t);
    }
  }
  const topByMonth: DashboardData["topByMonth"] = {};
  for (const [m, byName] of top) {
    topByMonth[m] = [...byName]
      .map(([name, t]) => ({ name, ...t }))
      .sort((a, b) => b.units - a.units || b.revenue - a.revenue)
      .slice(0, 3);
  }

  return {
    kpis: {
      revenue: revenueAgg._sum.totalAmount ?? 0,
      orders,
      cancelledOrders,
      pendingToShip,
      lowStock,
      outOfStock,
    },
    years,
    year,
    months,
    topByMonth,
    recentOrders: recent.map((o) => ({ ...o, createdAt: o.createdAt.toISOString() })),
    lowStockVariants: lowVariants.map((v) => ({
      id: v.id,
      productName: v.product.name,
      label: v.label,
      jarSize: v.jarSize,
      stockCount: v.stockCount,
    })),
  };
}
