import { env } from "./config/env.js";
import { prisma } from "./config/prisma.js";
import { ensureDatabaseSchema } from "./config/schema.js";
import { createApp } from "./api/app.js";
import { startBot } from "./bot/client.js";

const app = createApp();

const main = async () => {
  console.log("Syncing database schema");
  await ensureDatabaseSchema();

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
