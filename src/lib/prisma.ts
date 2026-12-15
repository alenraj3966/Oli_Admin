import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

/**
 * Singleton Prisma client, reused across dev hot-reloads and warm serverless invocations.
 * Points at the SAME database as the storefront (DATABASE_URL).
 */
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createPrismaClient() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set. Add it to your .env file (the storefront's database URL).");
  }
  if (process.env.VERCEL && /@(localhost|127\.0\.0\.1|\[::1\])[:/]/i.test(connectionString)) {
    throw new Error(
      "DATABASE_URL on Vercel points at localhost. Set it to the storefront's hosted Postgres URL in Project → Settings → Environment Variables, then redeploy.",
    );
  }
  return new PrismaClient({
    adapter: new PrismaPg({ connectionString }),
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });
}

/**
 * Created on first use rather than at import, so `next build` (which imports every route
 * module to read its config) never needs a database connection string.
 */
export const prisma = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    const client = (globalForPrisma.prisma ??= createPrismaClient());
    const value = Reflect.get(client, prop, client);
    return typeof value === "function" ? value.bind(client) : value;
  },
});
