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

## Railway Deployment

1. Create a Railway project and add a MySQL database.
2. Deploy this repository.
3. Set environment variables from `.env.example`.
4. Set these production URLs:

```env
CLIENT_URL=https://your-service.up.railway.app
API_URL=https://your-service.up.railway.app
DISCORD_REDIRECT_URI=https://your-service.up.railway.app/api/auth/discord/callback
NODE_ENV=production
```

5. Add the production redirect URI to the Discord application OAuth2 settings.

Railway uses the included `Dockerfile` and runs Prisma migrations before starting the server.

Latest deployment note: Railway should deploy the `main` branch from this repository.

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
