import type { NextRequest } from "next/server";
import { guardApi } from "@/lib/auth";
import { jsonError, parseJson, serverError } from "@/lib/api";
import { listCategories } from "@/lib/categories";
import { slugify } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { categorySchema } from "@/lib/schemas";
import { refreshStorefront } from "@/lib/storefront";

/** GET /api/categories — scent families with candle counts. */
export async function GET() {
  const denied = await guardApi();
  if (denied) return denied;
  try {
    return Response.json({ categories: await listCategories() });
  } catch (err) {
    return serverError(err, "GET /api/categories");
  }
}

/** POST /api/categories { name, blurb, gradient } */
export async function POST(request: NextRequest) {
  const denied = await guardApi();
  if (denied) return denied;

  const { data, error } = await parseJson(request, categorySchema);
  if (error) return error;

  try {
    const slug = slugify(data.name).slice(0, 64);
    if (!slug) return jsonError(422, "Use letters or numbers in the name.", "VALIDATION_ERROR");
    const clash = await prisma.category.findFirst({
      where: { OR: [{ name: { equals: data.name, mode: "insensitive" } }, { slug }] },
      select: { id: true },
    });
    if (clash) return jsonError(409, `A category called “${data.name}” already exists.`, "CONFLICT");

    const last = await prisma.category.aggregate({ _max: { sortOrder: true } });
    const category = await prisma.category.create({
      data: { name: data.name, slug, blurb: data.blurb, gradient: data.gradient, sortOrder: (last._max.sortOrder ?? 0) + 1 },
    });
    const storefrontSynced = await refreshStorefront();
    return Response.json({ category, storefrontSynced }, { status: 201 });
  } catch (err) {
    return serverError(err, "POST /api/categories");
  }
}
