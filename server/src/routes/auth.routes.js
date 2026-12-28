import { Router } from "express";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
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
const setSessionCookie = (res, user, rememberMe = true) => {
  const options = { ...cookieOptions };
  if (!rememberMe) delete options.maxAge;
  res.cookie("token", signJwt(user, rememberMe ? "30d" : "1d"), options);
};

const emailCredentials = z.object({
  email: z.string().trim().email().max(254).transform((email) => email.toLowerCase()),
  password: z.string().min(10).max(128),
  rememberMe: z.boolean().optional().default(false)
});
const emailOnly = z.object({
  email: z.string().trim().email().max(254).transform((email) => email.toLowerCase()),
  locale: z.enum(["hr", "en"]).default("hr")
});
const resetPasswordInput = z.object({
  token: z.string().regex(/^[a-f0-9]{64}$/),
  password: z.string().min(10).max(128),
  rememberMe: z.boolean().optional().default(false)
});
const emailAuthLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many sign-in attempts. Try again in 15 minutes." }
});

authRouter.post("/register", emailAuthLimiter, validateBody(emailCredentials), asyncHandler(async (req, res) => {
  const { email, password, rememberMe } = req.body;
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) throw new HttpError(409, "An account with this email already exists. Sign in instead.", { code: "EMAIL_TAKEN" });

  const passwordHash = await bcrypt.hash(password, 12);
  const username = email.slice(0, email.indexOf("@")).slice(0, 80) || "Korisnik";
  const user = await prisma.user.create({ data: { email, passwordHash, username } });
  setSessionCookie(res, user, rememberMe);
  res.status(201).json({ ok: true });
}));

authRouter.post("/login", emailAuthLimiter, validateBody(emailCredentials), asyncHandler(async (req, res) => {
  const { email, password, rememberMe } = req.body;
  const user = await prisma.user.findUnique({ where: { email } });
  const valid = user?.passwordHash ? await bcrypt.compare(password, user.passwordHash) : false;
  if (!valid) throw new HttpError(401, "Email or password is incorrect.", { code: "BAD_CREDENTIALS" });
  setSessionCookie(res, user, rememberMe);
  res.json({ ok: true });
}));

authRouter.post("/forgot-password", emailAuthLimiter, validateBody(emailOnly), asyncHandler(async (req, res) => {
  if (!env.RESEND_API_KEY || !env.EMAIL_FROM) {
    throw new HttpError(503, "Password recovery is not configured yet. Contact support or configure the email service.", { code: "EMAIL_NOT_CONFIGURED" });
  }

  const { email, locale } = req.body;
  const english = locale === "en";
  const user = await prisma.user.findUnique({ where: { email } });
  if (user?.passwordHash) {
    const rawToken = randomBytes(32).toString("hex");
    const tokenHash = createHash("sha256").update(rawToken).digest("hex");
    await prisma.passwordResetToken.deleteMany({ where: { userId: user.id } });
    await prisma.passwordResetToken.create({
      data: { tokenHash, userId: user.id, expiresAt: new Date(Date.now() + 30 * 60 * 1000) }
    });

    const resetUrl = new URL("/app", env.CLIENT_URL);
    resetUrl.searchParams.set("reset", rawToken);
    const emailResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: env.EMAIL_FROM,
        to: [user.email],
        subject: english ? "Reset your DevCore password" : "Resetiraj DevCore lozinku",
        html: english
          ? `<div style="font-family:Arial,sans-serif;line-height:1.6;color:#171923"><h2>Password reset</h2><p>We received a request to reset the password for your DevCore portal account.</p><p><a href="${resetUrl.toString()}" style="display:inline-block;padding:12px 18px;background:#5865f2;color:#fff;text-decoration:none;border-radius:8px">Set a new password</a></p><p>This link expires in 30 minutes and can only be used once. If you did not request this, ignore this email.</p><p>Support: <a href="mailto:devcorestudio28@gmail.com">devcorestudio28@gmail.com</a></p></div>`
          : `<div style="font-family:Arial,sans-serif;line-height:1.6;color:#171923"><h2>Reset lozinke</h2><p>Primili smo zahtjev za novu lozinku za DevCore portal.</p><p><a href="${resetUrl.toString()}" style="display:inline-block;padding:12px 18px;background:#5865f2;color:#fff;text-decoration:none;border-radius:8px">Postavi novu lozinku</a></p><p>Link vrijedi 30 minuta i može se iskoristiti samo jednom. Ako nisi tražio/la reset, zanemari ovu poruku.</p><p>Podrška: <a href="mailto:devcorestudio28@gmail.com">devcorestudio28@gmail.com</a></p></div>`,
        text: english
          ? `Open this link to set a new DevCore password (expires in 30 minutes): ${resetUrl.toString()}\n\nSupport: devcorestudio28@gmail.com`
          : `Otvori ovaj link za postavljanje nove DevCore lozinke (vrijedi 30 minuta): ${resetUrl.toString()}\n\nPodrška: devcorestudio28@gmail.com`
      })
    });
    if (!emailResponse.ok) {
      await prisma.passwordResetToken.deleteMany({ where: { userId: user.id, tokenHash } });
      console.error("Password reset email failed with status", emailResponse.status);
      throw new HttpError(502, "Email se nije mogao poslati. Pokušaj ponovo kasnije.", { code: "EMAIL_SEND_FAILED" });
    }
  }

  res.json({
    ok: true,
    message: english
      ? "If an account exists, a password reset link has been sent."
      : "Ako račun postoji, poslan je link za promjenu lozinke."
  });
}));

authRouter.post("/reset-password", emailAuthLimiter, validateBody(resetPasswordInput), asyncHandler(async (req, res) => {
  const { token, password, rememberMe } = req.body;
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const reset = await prisma.passwordResetToken.findFirst({
    where: { tokenHash, expiresAt: { gt: new Date() } },
    include: { user: true }
  });
  if (!reset?.user.passwordHash) throw new HttpError(400, "Reset link is invalid or has expired. Request a new one.", { code: "RESET_LINK_INVALID" });

  const passwordHash = await bcrypt.hash(password, 12);
  const user = await prisma.$transaction(async (transaction) => {
    const consumed = await transaction.passwordResetToken.deleteMany({
      where: { id: reset.id, expiresAt: { gt: new Date() } }
    });
    if (!consumed.count) throw new HttpError(400, "Reset link is invalid or has expired. Request a new one.", { code: "RESET_LINK_INVALID" });
    await transaction.user.update({ where: { id: reset.userId }, data: { passwordHash } });
    await transaction.passwordResetToken.deleteMany({ where: { userId: reset.userId } });
    return transaction.user.findUnique({ where: { id: reset.userId } });
  });
  setSessionCookie(res, user, rememberMe);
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
