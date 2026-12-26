import { PrismaClient } from "@prisma/client";
import { env } from "./env.js";

const databaseUrl = new URL(env.DATABASE_URL);
databaseUrl.searchParams.set("sslaccept", "strict");

export const prisma = new PrismaClient({
  datasources: { db: { url: databaseUrl.toString() } },
  log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"]
});
