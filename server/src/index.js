import { env } from "./config/env.js";
import { prisma } from "./config/prisma.js";
import { createApp } from "./api/app.js";
import { startBot } from "./bot/client.js";

const app = createApp();

const main = async () => {
  await prisma.$connect();
  await startBot();
  app.listen(env.PORT, () => {
    console.log(`API listening on port ${env.PORT}`);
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
