import type { NextRequest } from "next/server";
import { guardApi } from "@/lib/auth";
import { jsonError, parseJson, serverError } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { categorySchema } from "@/lib/schemas";
import { refreshStorefront } from "@/lib/storefront";

/**
 * PATCH /api/categories/:id { name, blurb, gradient } — rename / restyle.
 * The slug is kept so existing storefront links (/shop?category=…) keep working.
 */
export async function PATCH(request: NextRequest, ctx: RouteContext<"/api/categories/[id]">) {
  const denied = await guardApi();
  if (denied) return denied;
  const { id } = await ctx.params;

  const { data, error } = await parseJson(request, categorySchema);
  if (error) return error;

  try {
    const clash = await prisma.category.findFirst({
      where: { name: { equals: data.name, mode: "insensitive" }, id: { not: id } },
      select: { id: true },
    });
    if (clash) return jsonError(409, `A category called “${data.name}” already exists.`, "CONFLICT");

    const category = await prisma.category.update({ where: { id }, data });
    const storefrontSynced = await refreshStorefront();
    return Response.json({ category, storefrontSynced });
  } catch (err) {
    return serverError(err, `PATCH /api/categories/${id}`);
  }
}

/** DELETE /api/categories/:id — only when no candle (archived or not) belongs to it. */
export async function DELETE(_request: NextRequest, ctx: RouteContext<"/api/categories/[id]">) {
  const denied = await guardApi();
  if (denied) return denied;
  const { id } = await ctx.params;

  try {
    const count = await prisma.product.count({ where: { categoryId: id } });
    if (count > 0) {
      return jsonError(
        409,
        `Move or delete the ${count} candle${count === 1 ? "" : "s"} in this category first (archived candles count too).`,
        "CATEGORY_NOT_EMPTY",
      );
    }
    await prisma.category.delete({ where: { id } });
    const storefrontSynced = await refreshStorefront();
    return Response.json({ deleted: true, storefrontSynced });
  } catch (err) {
    return serverError(err, `DELETE /api/categories/${id}`);
  }
}
