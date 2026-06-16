import { execFileSync } from "node:child_process";
import { env } from "./config/env.js";
import { prisma } from "./config/prisma.js";
import { createApp } from "./api/app.js";
import { startBot } from "./bot/client.js";

const app = createApp();

const syncDatabaseSchema = () => {
  const npxCommand = process.platform === "win32" ? "npx.cmd" : "npx";

  execFileSync(
    npxCommand,
    ["prisma", "db", "push", "--schema", "server/prisma/schema.prisma", "--skip-generate"],
    {
      stdio: "inherit",
      env: {
        ...process.env,
        PRISMA_HIDE_UPDATE_MESSAGE: "1"
      }
    }
  );
};

const main = async () => {
  console.log("Syncing database schema");
  syncDatabaseSchema();

  try {
    await prisma.$connect();
    console.log("Database connected");
  } catch (error) {
    console.error("Database connection failed", error);
    throw error;
  }

  console.log(`Starting API on port ${env.PORT}`);

  app.listen(env.PORT, () => {
    console.log(`API listening on port ${env.PORT}`);
  });

  startBot()
    .then(() => console.log("Discord bot startup completed"))
    .catch((error) => {
      console.error("Discord bot failed to start", error);
    });
};

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

process.on("SIGINT", async () => {
  await prisma.$disconnect();
  process.exit(0);
});
