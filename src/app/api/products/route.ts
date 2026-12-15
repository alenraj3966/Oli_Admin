import type { NextRequest } from "next/server";
import { guardApi } from "@/lib/auth";
import { jsonError, parseJson, serverError } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { createProduct, listProducts } from "@/lib/products";
import { createProductSchema } from "@/lib/schemas";
import { refreshStorefront } from "@/lib/storefront";

/** GET /api/products — every candle, including archived ones. */
export async function GET() {
  const denied = await guardApi();
  if (denied) return denied;
  try {
    const products = await listProducts();
    return Response.json({ products, count: products.length });
  } catch (err) {
    return serverError(err, "GET /api/products");
  }
}

/** POST /api/products — create a candle and its three jar sizes. */
export async function POST(request: NextRequest) {
  const denied = await guardApi();
  if (denied) return denied;

  const { data, error } = await parseJson(request, createProductSchema);
  if (error) return error;

  try {
    const [category, clash] = await Promise.all([
      prisma.category.findUnique({ where: { id: data.categoryId }, select: { id: true } }),
      prisma.product.findUnique({ where: { slug: data.slug }, select: { id: true } }),
    ]);
    if (!category) return jsonError(422, "Choose a category.", "INVALID_CATEGORY");
    if (clash) return jsonError(409, `The slug “${data.slug}” is already used by another candle.`, "SLUG_TAKEN");

    const product = await createProduct(data);
    const storefrontSynced = await refreshStorefront();
    return Response.json({ product, storefrontSynced }, { status: 201 });
  } catch (err) {
    return serverError(err, "POST /api/products");
  }
}
