import type { NextRequest } from "next/server";
import { z } from "zod";
import { guardApi } from "@/lib/auth";
import { jsonError, parseJson, serverError } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { ProductError, deleteOrArchiveProduct, getProduct, setProductFlags, updateProduct } from "@/lib/products";
import { productSchema } from "@/lib/schemas";
import { refreshStorefront } from "@/lib/storefront";

const flagsSchema = z
  .object({ inStock: z.boolean().optional(), isBestseller: z.boolean().optional(), isArchived: z.boolean().optional() })
  .strict()
  .refine((f) => Object.keys(f).length > 0, "Nothing to update");

/** GET /api/products/:id */
export async function GET(_request: NextRequest, ctx: RouteContext<"/api/products/[id]">) {
  const denied = await guardApi();
  if (denied) return denied;
  const { id } = await ctx.params;
  try {
    const product = await getProduct(id);
    return product ? Response.json({ product }) : jsonError(404, "Candle not found.", "NOT_FOUND");
  } catch (err) {
    return serverError(err, `GET /api/products/${id}`);
  }
}

/** PUT /api/products/:id — save the full edit form. */
export async function PUT(request: NextRequest, ctx: RouteContext<"/api/products/[id]">) {
  const denied = await guardApi();
  if (denied) return denied;
  const { id } = await ctx.params;

  const { data, error } = await parseJson(request, productSchema);
  if (error) return error;

  try {
    const [category, clash] = await Promise.all([
      prisma.category.findUnique({ where: { id: data.categoryId }, select: { id: true } }),
      prisma.product.findFirst({ where: { slug: data.slug, id: { not: id } }, select: { id: true } }),
    ]);
    if (!category) return jsonError(422, "Choose a category.", "INVALID_CATEGORY");
    if (clash) return jsonError(409, `The slug “${data.slug}” is already used by another candle.`, "SLUG_TAKEN");

    const product = await updateProduct(id, data);
    if (!product) return jsonError(404, "Candle not found.", "NOT_FOUND");
    const storefrontSynced = await refreshStorefront();
    return Response.json({ product, storefrontSynced });
  } catch (err) {
    return serverError(err, `PUT /api/products/${id}`);
  }
}

/** PATCH /api/products/:id { inStock?, isBestseller?, isArchived? } — quick toggles. */
export async function PATCH(request: NextRequest, ctx: RouteContext<"/api/products/[id]">) {
  const denied = await guardApi();
  if (denied) return denied;
  const { id } = await ctx.params;

  const { data, error } = await parseJson(request, flagsSchema);
  if (error) return error;

  try {
    const product = await setProductFlags(id, data);
    if (!product) return jsonError(404, "Candle not found.", "NOT_FOUND");
    const storefrontSynced = await refreshStorefront();
    return Response.json({ product, storefrontSynced });
  } catch (err) {
    if (err instanceof ProductError) return jsonError(err.status, err.message, "INVALID_STATE");
    return serverError(err, `PATCH /api/products/${id}`);
  }
}

/**
 * DELETE /api/products/:id — removes a never-ordered candle; one with order history is
 * archived instead so historical OrderItems keep their product and jar references.
 */
export async function DELETE(_request: NextRequest, ctx: RouteContext<"/api/products/[id]">) {
  const denied = await guardApi();
  if (denied) return denied;
  const { id } = await ctx.params;
  try {
    const result = await deleteOrArchiveProduct(id);
    if (!result) return jsonError(404, "Candle not found.", "NOT_FOUND");
    const storefrontSynced = await refreshStorefront();
    return Response.json({ result, storefrontSynced });
  } catch (err) {
    return serverError(err, `DELETE /api/products/${id}`);
  }
}
