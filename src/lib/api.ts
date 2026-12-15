import "server-only";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";

export type ApiError = { error: string; code?: string; details?: unknown };

export function jsonError(status: number, error: string, code?: string, details?: unknown) {
  const body: ApiError = { error };
  if (code) body.code = code;
  if (details !== undefined) body.details = details;
  return Response.json(body, { status });
}

export function serverError(err: unknown, context: string) {
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") return jsonError(409, "That value is already in use.", "CONFLICT", err.meta);
    if (err.code === "P2025") return jsonError(404, "Record not found.", "NOT_FOUND");
    if (err.code === "P2021" || err.code === "P2022") {
      console.error(`[admin-api] ${context}:`, err);
      return jsonError(500, "The database is missing a table or column this app needs. Run `npx prisma db push` against it.", "SCHEMA_OUT_OF_DATE");
    }
  }
  console.error(`[admin-api] ${context}:`, err);
  return jsonError(500, "Something went wrong. Please try again.", "INTERNAL_ERROR");
}

/** Parses a JSON body against a schema, returning either the data or an error Response. */
export async function parseJson<T extends z.ZodType>(
  request: Request,
  schema: T,
): Promise<{ data: z.infer<T>; error?: never } | { data?: never; error: Response }> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return { error: jsonError(400, "Malformed JSON body", "INVALID_JSON") };
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    const where = first?.path.length ? `${first.path.join(".")}: ` : "";
    return {
      error: jsonError(422, `${where}${first?.message ?? "Invalid input"}`, "VALIDATION_ERROR", z.flattenError(parsed.error)),
    };
  }
  return { data: parsed.data };
}
