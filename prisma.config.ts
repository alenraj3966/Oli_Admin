import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  datasource: {
    // Read directly rather than via env(): `prisma generate` (run on `npm install`) needs no database.
    url: process.env.DATABASE_URL,
  },
});
