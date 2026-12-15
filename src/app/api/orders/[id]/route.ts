import type { NextRequest } from "next/server";
import { guardApi } from "@/lib/auth";
import { jsonError, parseJson, serverError } from "@/lib/api";
import { OrderActionError, applyOrderAction, getOrderDetail } from "@/lib/orders";
import { orderActionSchema } from "@/lib/schemas";
import { refreshStorefront } from "@/lib/storefront";

/** GET /api/orders/:id — full order for the detail drawer. */
export async function GET(_request: NextRequest, ctx: RouteContext<"/api/orders/[id]">) {
  const denied = await guardApi();
  if (denied) return denied;
  const { id } = await ctx.params;
  try {
    const order = await getOrderDetail(id);
    return order ? Response.json({ order }) : jsonError(404, "Order not found.", "NOT_FOUND");
  } catch (err) {
    return serverError(err, `GET /api/orders/${id}`);
  }
}

/** PATCH /api/orders/:id { action: "ship" | "deliver" | "cancel" } */
export async function PATCH(request: NextRequest, ctx: RouteContext<"/api/orders/[id]">) {
  const denied = await guardApi();
  if (denied) return denied;
  const { id } = await ctx.params;

  const { data, error } = await parseJson(request, orderActionSchema);
  if (error) return error;

  try {
    const { restocked } = await applyOrderAction(id, data.action);
    // Cancelling changed stock levels the storefront shows.
    const storefrontSynced = restocked ? await refreshStorefront() : null;
    const order = await getOrderDetail(id);
    return Response.json({ order, restocked, storefrontSynced });
  } catch (err) {
    if (err instanceof OrderActionError) return jsonError(err.status, err.message, "INVALID_TRANSITION");
    return serverError(err, `PATCH /api/orders/${id}`);
  }
}
