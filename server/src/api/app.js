import express from "express";
import cookieParser from "cookie-parser";
import morgan from "morgan";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { env } from "../config/env.js";
import { isProduction } from "../config/env.js";
import { securityMiddleware } from "../middleware/security.js";
import { notFound, errorHandler } from "../utils/http.js";
import { authRouter } from "../routes/auth.routes.js";
import { guildRouter } from "../routes/guild.routes.js";
import { templateRouter } from "../routes/template.routes.js";
import { messageRouter } from "../routes/message.routes.js";
import { statusRouter } from "../routes/status.routes.js";
import { logRouter } from "../routes/log.routes.js";
import { ticketRouter } from "../routes/ticket.routes.js";
import { guestSupportRouter, mobileRouter } from "../routes/mobile.routes.js";

export const createApp = () => {
  const app = express();
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const clientDist = path.resolve(__dirname, "../../../client/dist");
  app.set("trust proxy", 1);
  app.use(morgan("combined"));
  app.use(securityMiddleware);
  app.use("/api/messages/send", express.json({ limit: "12mb" }));
  app.use("/api/mobile/tickets", express.json({ limit: "6mb" }));
  app.use(express.json({ limit: "1mb" }));
  app.use(cookieParser(env.COOKIE_SECRET));

  app.use("/api", (_req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });

  app.use("/api/auth", authRouter);
  app.use("/api/guilds", guildRouter);
  app.use("/api/templates", templateRouter);
  app.use("/api/messages", messageRouter);
  app.use("/api/status", statusRouter);
  app.use("/api/logs", logRouter);
  app.use("/api/tickets", ticketRouter);
  app.use("/api/mobile/support-public", guestSupportRouter);
  app.use("/api/mobile", mobileRouter);

  if (isProduction) {
    app.use(express.static(clientDist));
    app.get("*", (req, res, next) => {
      if (req.path.startsWith("/api")) return next();
      res.sendFile(path.join(clientDist, "index.html"));
    });
  }

  app.use(notFound);
  app.use(errorHandler);
  return app;
};
