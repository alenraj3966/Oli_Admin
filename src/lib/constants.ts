/** Shared, client-safe constants and enums mirrored from the Prisma schema. */

export const LOW_STOCK_THRESHOLD = 5;

export type StockLevel = "in" | "low" | "out";
export const stockLevel = (n: number): StockLevel => (n <= 0 ? "out" : n <= LOW_STOCK_THRESHOLD ? "low" : "in");

export const ORDER_STATUSES = ["PROCESSING", "SHIPPED", "DELIVERED", "CANCELLED"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const PAYMENT_STATUSES = ["PAID", "PENDING", "FAILED"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export type PaymentMethod = "CARD" | "UPI" | "COD";

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  PROCESSING: "Processing",
  SHIPPED: "Shipped",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
};

export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  PAID: "Paid",
  PENDING: "Pending",
  FAILED: "Failed",
};

export const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = {
  UPI: "UPI",
  CARD: "Card",
  COD: "Cash on Delivery",
};

/** Every candle carries this origin tag (fixed brand rule). */
export const ORIGIN_TAG = "Hand-poured";

/** Category tile backgrounds used on the storefront home page. */
export const CATEGORY_GRADIENTS = [
  { name: "Sandal", value: "linear-gradient(160deg,#5A2A1E,#2E120C)" },
  { name: "Crimson", value: "linear-gradient(160deg,#A8343A,#631216)" },
  { name: "Amber", value: "linear-gradient(160deg,#9A6A2A,#5A2E12)" },
  { name: "Gold", value: "linear-gradient(160deg,#C59B43,#7A5A1E)" },
  { name: "Ink", value: "linear-gradient(160deg,#3B2A24,#1C120E)" },
  { name: "Rose", value: "linear-gradient(160deg,#B4646A,#6E2A30)" },
] as const;

/** Max size of an uploaded (base64) product image, in characters of the data URL. */
export const MAX_IMAGE_DATA_URL = 1_400_000;
