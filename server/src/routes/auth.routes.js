import { Router } from "express";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import bcrypt from "bcryptjs";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { env, isProduction } from "../config/env.js";
import { prisma } from "../config/prisma.js";
import { asyncHandler, HttpError } from "../utils/http.js";
import { exchangeCode, fetchCurrentUser } from "../services/discordApi.js";
import { signJwt, requireAuth } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";

export const authRouter = Router();

const makeOAuthState = (destination) => {
  const nonce = randomBytes(18).toString("hex");
  const payload = `${destination}.${nonce}`;
  const signature = createHmac("sha256", env.COOKIE_SECRET).update(payload).digest("hex");
  return `${payload}.${signature}`;
};

const getOAuthDestination = (state) => {
  if (typeof state !== "string") throw new HttpError(400, "Invalid OAuth state. Start the Discord login again.");
  const [destination, nonce, signature, extra] = state.split(".");
  if (!nonce || !signature || extra || !["dashboard", "app"].includes(destination)) {
    throw new HttpError(400, "Invalid OAuth state. Start the Discord login again.");
  }
  const expected = createHmac("sha256", env.COOKIE_SECRET).update(`${destination}.${nonce}`).digest("hex");
  const receivedBytes = Buffer.from(signature);
  const expectedBytes = Buffer.from(expected);
  if (receivedBytes.length !== expectedBytes.length || !timingSafeEqual(receivedBytes, expectedBytes)) {
    throw new HttpError(400, "Invalid OAuth state. Start the Discord login again.");
  }
  return destination;
};

const cookieOptions = {
  httpOnly: true,
  sameSite: isProduction ? "none" : "lax",
  secure: isProduction,
  maxAge: 30 * 24 * 60 * 60 * 1000
};

const emailCredentials = z.object({
  email: z.string().trim().email().max(254).transform((email) => email.toLowerCase()),
  password: z.string().min(10).max(128)
});
const emailAuthLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many sign-in attempts. Try again in 15 minutes." }
});

authRouter.post("/register", emailAuthLimiter, validateBody(emailCredentials), asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) throw new HttpError(409, "An account with this email already exists. Sign in instead.");

  const passwordHash = await bcrypt.hash(password, 12);
  const username = email.slice(0, email.indexOf("@")).slice(0, 80) || "Korisnik";
  const user = await prisma.user.create({ data: { email, passwordHash, username } });
  res.cookie("token", signJwt(user), cookieOptions);
  res.status(201).json({ ok: true });
}));

authRouter.post("/login", emailAuthLimiter, validateBody(emailCredentials), asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await prisma.user.findUnique({ where: { email } });
  const valid = user?.passwordHash ? await bcrypt.compare(password, user.passwordHash) : false;
  if (!valid) throw new HttpError(401, "Email or password is incorrect.");
  res.cookie("token", signJwt(user), cookieOptions);
  res.json({ ok: true });
}));

const redirectToDiscord = (destination, res) => {
  const params = new URLSearchParams({
    client_id: env.DISCORD_CLIENT_ID,
    redirect_uri: env.DISCORD_REDIRECT_URI,
    response_type: "code",
    scope: "identify guilds",
    state: makeOAuthState(destination)
  });
  res.redirect(`https://discord.com/oauth2/authorize?${params}`);
};

authRouter.get("/discord", (_req, res) => redirectToDiscord("dashboard", res));
authRouter.get("/discord/mobile", (_req, res) => redirectToDiscord("app", res));

authRouter.get("/discord/callback", asyncHandler(async (req, res) => {
  const { code, state } = req.query;
  if (!code || typeof code !== "string") throw new HttpError(400, "Missing OAuth code");
  const destination = getOAuthDestination(state);
  const token = await exchangeCode(code);
  const discordUser = await fetchCurrentUser(token.access_token);

  const user = await prisma.user.upsert({
    where: { discordId: discordUser.id },
    update: {
      username: discordUser.username,
      discriminator: discordUser.discriminator,
      avatar: discordUser.avatar,
      accessToken: token.access_token,
      refreshToken: token.refresh_token,
      tokenExpiresAt: new Date(Date.now() + token.expires_in * 1000)
    },
    create: {
      discordId: discordUser.id,
      username: discordUser.username,
      discriminator: discordUser.discriminator,
      avatar: discordUser.avatar,
      accessToken: token.access_token,
      refreshToken: token.refresh_token,
      tokenExpiresAt: new Date(Date.now() + token.expires_in * 1000)
    }
  });

  res.cookie("token", signJwt(user), cookieOptions);
  res.redirect(`${env.CLIENT_URL}/${destination === "app" ? "app" : "dashboard"}`);
}));

authRouter.get("/me", requireAuth, (req, res) => {
  res.json({
    id: req.user.id,
    discordId: req.user.discordId,
    email: req.user.email,
    username: req.user.username,
    avatar: req.user.avatar
  });
});

authRouter.post("/logout", (_req, res) => {
  res.clearCookie("token", cookieOptions);
  res.json({ ok: true });
});
