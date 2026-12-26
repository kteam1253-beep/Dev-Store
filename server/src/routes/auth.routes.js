import { Router } from "express";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { env, isProduction } from "../config/env.js";
import { prisma } from "../config/prisma.js";
import { asyncHandler, HttpError } from "../utils/http.js";
import { exchangeCode, fetchCurrentUser } from "../services/discordApi.js";
import { signJwt, requireAuth } from "../middleware/auth.js";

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
  maxAge: 7 * 24 * 60 * 60 * 1000
};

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
    username: req.user.username,
    avatar: req.user.avatar
  });
});

authRouter.post("/logout", (_req, res) => {
  res.clearCookie("token", cookieOptions);
  res.json({ ok: true });
});
