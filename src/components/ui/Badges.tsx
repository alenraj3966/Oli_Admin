import { CheckCircle2, CircleDashed, PackageCheck, Truck, XCircle, AlertTriangle, Ban, Flame } from "lucide-react";
import {
  ORDER_STATUS_LABEL,
  PAYMENT_STATUS_LABEL,
  stockLevel,
  type OrderStatus,
  type PaymentStatus,
} from "@/lib/constants";

const ORDER_TONE: Record<OrderStatus, string> = {
  PROCESSING: "badge-warning",
  SHIPPED: "badge-info",
  DELIVERED: "badge-success",
  CANCELLED: "badge-neutral",
};
const ORDER_ICON = { PROCESSING: CircleDashed, SHIPPED: Truck, DELIVERED: PackageCheck, CANCELLED: Ban } as const;

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const Icon = ORDER_ICON[status];
  return (
    <span className={`badge ${ORDER_TONE[status]}`}>
      <Icon className="size-3" aria-hidden />
      {ORDER_STATUS_LABEL[status]}
    </span>
  );
}

const PAY_TONE: Record<PaymentStatus, string> = { PAID: "badge-success", PENDING: "badge-warning", FAILED: "badge-danger" };
const PAY_ICON = { PAID: CheckCircle2, PENDING: CircleDashed, FAILED: XCircle } as const;

export function PaymentBadge({ status }: { status: PaymentStatus }) {
  const Icon = PAY_ICON[status];
  return (
    <span className={`badge ${PAY_TONE[status]}`}>
      <Icon className="size-3" aria-hidden />
      {PAYMENT_STATUS_LABEL[status]}
    </span>
  );
}

export function StockBadge({ count }: { count: number }) {
  const level = stockLevel(count);
  if (level === "out")
    return (
      <span className="badge badge-danger">
        <XCircle className="size-3" aria-hidden /> Out of stock
      </span>
    );
  if (level === "low")
    return (
      <span className="badge badge-warning">
        <AlertTriangle className="size-3" aria-hidden /> Low stock
      </span>
    );
  return (
    <span className="badge badge-success">
      <CheckCircle2 className="size-3" aria-hidden /> In stock
    </span>
  );
}

export function BestsellerBadge() {
  return (
    <span className="badge badge-gold">
      <Flame className="size-3" aria-hidden /> Bestseller
    </span>
  );
}
