# Discord Bot Dashboard

Production-ready Discord bot and web dashboard built with Node.js, Express, Discord.js v14, React, Vite, TailwindCSS, Prisma, MySQL, Discord OAuth2, and JWT cookie authentication.

## Features

- Discord OAuth login with guild filtering for Administrator or Manage Server permissions
- Bot status, server selector, settings, welcome/leave messages, autoroles, logging, tickets, verification, and moderation settings
- Slash commands: `/ping`, `/userinfo`, `/serverinfo`, `/avatar`, `/ban`, `/kick`, `/timeout`, `/warn`, `/warnings`, `/clear`, `/ticket`, `/verify`
- Advanced embed builder with live Discord-style preview, color, author, images, footer, timestamp, unlimited local fields with drag sorting, and multiple embeds per message payload
- Button builder for link, primary, secondary, success, and danger buttons with emoji, URL, and custom ID support
- Message sender for guild, channel, saved embed, saved buttons, and content
- Template save, duplicate, delete, and search workflows
- Helmet, rate limiting, input validation, XSS sanitization, secure cookies, and JWT sessions

## Local Setup

1. Create a Discord application at <https://discord.com/developers/applications>.
2. Add a bot and enable these privileged gateway intents: Server Members Intent and Message Content Intent.
3. Add OAuth2 redirect URI: `http://localhost:4000/api/auth/discord/callback`.
4. Copy `.env.example` to `.env` and fill in Discord credentials.
5. Start MySQL and the app:

```bash
docker compose up --build
```

For manual development:

```bash
npm install
npm run prisma:generate
npm run prisma:dev -w server
npm run dev
```

The dashboard runs at `http://localhost:5173` in dev and the API at `http://localhost:4000`.

## Discord Bot Invite

Use this invite URL, replacing the client ID:

```text
https://discord.com/oauth2/authorize?client_id=YOUR_CLIENT_ID&permissions=8&scope=bot%20applications.commands
```

Administrator permission is easiest for first deployment. Reduce permissions later if your server policy requires it.

## Northflank Deployment

1. Create a Northflank project and deploy this repository as a combined API and dashboard service using the included `Dockerfile` (repository root as build context).
2. Add the Northflank MySQL database and connect the service to it. Copy the database's internal host, username, password, and database name into `DATABASE_URL`:

```text
mysql://USERNAME:PASSWORD@HOST:PORT/DATABASE
```

Use the internal hostname and port shown by Northflank. URL-encode special characters in the username and password. Keep this value in Northflank secrets/environment variables; do not commit it.

3. Configure the service to listen on port `4000` (or use the `PORT` provided by Northflank). Set the required environment variables from `.env.example`, including the Discord application credentials and strong `JWT_SECRET` and `COOKIE_SECRET` values.
4. Once Northflank assigns a public service URL, set these values to that same URL:

```env
CLIENT_URL=https://your-service.northflank.app
API_URL=https://your-service.northflank.app
VITE_API_URL=https://your-service.northflank.app
DISCORD_REDIRECT_URI=https://your-service.northflank.app/api/auth/discord/callback
NODE_ENV=production
```

5. Add the production redirect URI to the Discord application's OAuth2 settings and expose port `4000` publicly on the service.

The app applies its SQL migrations during startup. The dashboard assets are compiled into the same Docker image and served by the API, so one public service URL can be used for both `CLIENT_URL` and `API_URL`.

## Project Structure

```text
server/
  prisma/          Database schema and migration
  src/api          Express app setup
  src/bot          Discord.js client, events, slash commands
  src/routes       REST API routes
  src/services     Discord API, guild access, embed/button conversion
client/
  src/components   Dashboard layout and reusable UI
  src/pages        Dashboard pages
```

## Notes

- Template editing is supported at the API level through `PUT /api/templates/embeds/:id` and `PUT /api/templates/buttons/:id`; the current UI includes save, duplicate, delete, and search.
- Button custom IDs are sent to Discord and ready for future interaction handlers.
- Logs are persisted in MySQL and shown in the dashboard.

## Mobile Portal

The role-based mobile portal is available at `/app` on the deployed service and can be installed from a mobile browser using its **Add to Home Screen** option. It uses the same Discord OAuth callback as the dashboard.

- `1510695446039887882` (Vlasnik): full dashboard access and all mobile tickets.
- `1510700217920651445` (Pomoćnik): mobile ticket inbox, replies, and ticket closure.
- `1510700556275159260` (Novi Član): service catalog and their own ticket conversations.

The bot must be in the Discord server with **Server Members Intent** enabled in the Discord Developer Portal. Services shown in the mobile catalog come from the dashboard's ticket categories. Conversations use the same Discord ticket channels and database records as the bot.

Portal code lives in `client/src/portal/` (screens, translations in `i18n.js`, styles in `portal.css`) and `server/src/services/portalTickets.js`. Messages sent from the portal are posted by the bot with a signature line (`**name · Portal:**` for customers, `**name · Tim:**` for staff); the portal reads that line to show the real author, so keep its format if you change the bot.
