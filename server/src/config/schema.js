import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import mysql from "mysql2/promise";
import { env } from "./env.js";

const ignoredMysqlErrors = new Set([
  "ER_TABLE_EXISTS_ERROR",
  "ER_DUP_FIELDNAME",
  "ER_DUP_KEYNAME",
  "ER_FK_DUP_NAME"
]);

const migrationsPath = path.join(process.cwd(), "server", "prisma", "migrations");

const getMigrationStatements = () =>
  readdirSync(migrationsPath)
    .sort()
    .flatMap((directory) => {
      const migrationPath = path.join(migrationsPath, directory, "migration.sql");
      return readFileSync(migrationPath, "utf8")
        .split("\n")
        .filter((line) => !line.trim().startsWith("--"))
        .join("\n")
        .replaceAll("CREATE TABLE `", "CREATE TABLE IF NOT EXISTS `")
        .split(";")
        .map((statement) => statement.trim())
        .filter(Boolean);
    });

export const ensureDatabaseSchema = async () => {
  const connection = await mysql.createConnection(env.DATABASE_URL);

  try {
    for (const statement of getMigrationStatements()) {
      try {
        await connection.query(statement);
      } catch (error) {
        if (!ignoredMysqlErrors.has(error.code)) {
          throw error;
        }
      }
    }
  } finally {
    await connection.end();
  }
};
