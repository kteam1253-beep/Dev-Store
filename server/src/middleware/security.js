import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { env, isProduction } from "../config/env.js";

export const securityMiddleware = [
  helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false
  }),
  cors({
    origin: env.CLIENT_URL,
    credentials: true
  }),
  rateLimit({
    windowMs: 60 * 1000,
    max: isProduction ? 120 : 600,
    standardHeaders: true,
    legacyHeaders: false
  })
];
