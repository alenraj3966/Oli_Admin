import { z } from "zod";
import { CATEGORY_GRADIENTS, MAX_IMAGE_DATA_URL } from "@/lib/constants";

const id = z.string().trim().min(1).max(64);
const slug = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and single hyphens")
  .max(96);
const hex = z.string().trim().regex(/^#[0-9a-fA-F]{6}$/, "Use a hex colour like #8B1E24");
const notes = z
  .array(z.string().trim().min(1).max(60))
  .max(8, "At most 8 notes per tier")
  .transform((a) => [...new Set(a)]);

const imageUrl = z
  .string()
  .trim()
  .max(MAX_IMAGE_DATA_URL, "Image is too large — use a smaller file or an image URL")
  .refine(
    (v) =>
      v === "" ||
      /^https?:\/\/[^\s]+$/i.test(v) ||
      /^\/(?!\/)[^\s]*$/.test(v) ||
      /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(v),
    "Enter an https:// URL, a storefront path like /images/candles/x.svg, or upload a PNG/JPEG/WebP image",
  );

const rupees = z.coerce.number().int("Whole rupees only").min(1).max(10_00_000);

export const productSchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug,
  description: z.string().trim().min(10, "Write at least a sentence").max(4000),
  categoryId: id,
  price: rupees,
  weightGrams: z.coerce.number().int().min(10).max(10_000),
  burnTime: z.coerce.number().int().min(1).max(1000),
  topNotes: notes,
  heartNotes: notes,
  baseNotes: notes,
  imageUrl,
  shortNotes: z.string().trim().max(40).default(""),
  jarColor: hex,
  waxColor: hex,
  isBestseller: z.boolean(),
  inStock: z.boolean(),
});

export const createProductSchema = productSchema.extend({
  /** Initial stock per jar size label (Petite / Classic / Grand) */
  stock: z.record(z.string(), z.coerce.number().int().min(0).max(100_000)),
});

export const categorySchema = z.object({
  name: z.string().trim().min(2).max(60),
  blurb: z.string().trim().max(200).default(""),
  gradient: z.enum(CATEGORY_GRADIENTS.map((g) => g.value) as [string, ...string[]]),
});

export const inventorySchema = z.union([
  z.object({ variantId: id, delta: z.number().int().min(-10_000).max(10_000).refine((n) => n !== 0, "Delta must not be 0") }),
  z.object({ variantId: id, stockCount: z.number().int().min(0).max(100_000) }),
]);

export const orderActionSchema = z.object({
  action: z.enum(["ship", "deliver", "cancel"]),
});
