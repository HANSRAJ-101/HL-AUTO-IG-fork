# Discord Bot Setup & Usage Guide

Complete setup and usage guide for **HL Auto IG** — automatic Instagram link download, auto-delete, scheduled reel posting, and `/download` in Servers & DMs.

---

## 1. Create the Bot in Discord Developer Portal

1. Go to the [Discord Developer Portal](https://discord.com/developers/applications) and sign in.
2. Click **New Application**, enter a name (for example, `HL Auto IG`), accept the terms, and click **Create**.
3. Copy your **Application ID** (found on **General Information**) — this is your `CLIENT_ID`.

---

## 2. Get Your Bot Token & Enable Intents

1. In the left sidebar, click **Bot**.
2. Click **Reset Token** (or **Add Bot** if prompted) and copy the generated token immediately — this is your `DISCORD_TOKEN`.
   > Never share your bot token or commit `.env` to Git.
3. Under **Bot → Privileged Gateway Intents**, enable **Message Content Intent** and click **Save Changes**.
   *(Required so the bot can read Instagram links pasted by users in your channel.)*

---

## 3. Enable Server & DM Support (Installation + Invite)

1. In the left sidebar, click **Installation**:
   - Check both **User Install** and **Guild Install** under *Installation Contexts*.
   - Under **Default Install Settings → Guild Install**, add scopes `bot` and `applications.commands`.
   - Under **Default Install Settings → User Install**, add scope `applications.commands`.
2. In the left sidebar, go to **OAuth2 → URL Generator**:
   - **To invite the bot to a Server:**
     - Set **Integration Type** to `Guild Install`.
     - Check **Scopes**: `bot` and `applications.commands`.
     - Check **Bot Permissions**:
       - `View Channels`
       - `Send Messages`
       - `Manage Messages` *(required to auto-delete the user's link message after downloading)*
       - `Attach Files` *(required to post real video/photo attachments)*
       - `Embed Links` *(used for fallback links when a file exceeds 24 MB)*
     - Open the generated URL, select your server, and click **Authorize**.
   - **To use commands in any DM / Private Chat:**
     - Switch **Integration Type** to `User Install`.
     - Check **Scopes**: `applications.commands`.
     - Open the generated URL and click **Authorize** (*Add to My Apps*).

---

## 4. Configure `.env`

1. In the project folder, copy `.env.example` to `.env`:
   ```powershell
   Copy-Item .env.example .env
   ```
2. Fill in your settings in `.env`:
   ```env
   DISCORD_TOKEN=your_bot_token_here
   CLIENT_ID=your_application_id_here
   GUILD_ID=your_server_id_optional

   AUTO_LINK_ENABLED=true
   AUTO_DELETE_LINK=true
   AUTO_REEL_ENABLED=true
   AUTO_REEL_CHANNEL_ID=your_channel_id_here
   AUTO_REEL_LINK=
   CHECK_INTERVAL_SECONDS=60

   INSTAGRAM_SESSION_ID=your_instagram_sessionid_here
   ```

### Environment Variables Explained
- `GUILD_ID` — Registers commands **globally** (so DMs work) and also syncs slash commands instantly to that server and scopes auto-link if set.
- `AUTO_LINK_ENABLED=true` — Automatically downloads & posts any Instagram link pasted in `AUTO_REEL_CHANNEL_ID` (or Bot DMs).
- `AUTO_DELETE_LINK=true` — Automatically deletes the user's original link message in server channels once the download succeeds (requires **Manage Messages** permission).
- `AUTO_REEL_CHANNEL_ID` — The Discord channel ID where auto-link downloads and `/autoreel` posts are sent. *(Right-click a channel with Developer Mode on → **Copy Channel ID**.)*
- `AUTO_REEL_LINK` — *(Optional)* Instagram profile URL or `@username` to automatically poll for new reels every `CHECK_INTERVAL_SECONDS` (minimum `15`, default `60`).
- `INSTAGRAM_SESSION_ID` — Recommended so `yt-dlp` can download Instagram reels reliably without login walls:
  1. Open [instagram.com](https://www.instagram.com) in Chrome/Edge (logged into a secondary/test account).
  2. Press `F12` → **Application** → **Cookies** → `https://www.instagram.com`.
  3. Copy the **`sessionid`** cookie value into `.env` (the bot generates `cookies.txt` automatically), or copy `cookies.txt.example` to `cookies.txt` and fill in your Netscape cookie values.

---

## 5. Prerequisites & Running the Bot

Make sure these tools are installed and on your `PATH`:
- **Node.js** 18+ (`node -v`)
- **yt-dlp** (`yt-dlp --version`)
- **ffmpeg** (`ffmpeg -version`, used to merge separate video & audio streams into `.mp4`)

Install dependencies (first time only) and start the bot:

```powershell
npm install
npm start
```

Slash commands (`/download` and `/autoreel`) register automatically on startup when `CLIENT_ID` is set. You can also register them manually anytime with:

```powershell
npm run deploy
```

---

## 6. Using the Bot in Servers & DMs

### Automatic Link Download & Delete (Chat / DM)
1. Any user pastes an Instagram Reel, Post, TV, or Story link in `AUTO_REEL_CHANNEL_ID` (or in a DM with the bot).
2. The bot replies with `⏳ Downloading from Instagram...`.
3. Once downloaded, it automatically deletes the original link message (in server channels when `AUTO_DELETE_LINK=true`), updates its message to `📤 Uploading...`, and replaces it with `👤 Requested by: @user` plus the real playable `.mp4`/`.jpg` attachment (falling back to an embed link if the file exceeds Discord's 24 MB limit).

### Automatic Profile Reel Monitor (`/autoreel`)
- **In a Server:** `/autoreel setup link:https://www.instagram.com/username/ channel:#channel` *(also accepts `@username` or a reel URL; `channel` defaults to the current channel if omitted)*
- **In a DM:** `/autoreel setup link:https://www.instagram.com/username/` — Automatically sends new real `.mp4` reels to your DM with the bot.
- `/autoreel check` — Manually scans right now and posts any new reels.
- `/autoreel status` — Shows monitor status, destination, source URL, and last check time.
- `/autoreel stop` — Pauses automatic profile monitoring for the server or DM.

### On-Demand Media Download (`/download`)
- `/download type:<Video|Reels|Story|Highlights|Photo|Audio|DP> platform:<Auto Detect|...> url:<link>` — Downloads media from Instagram, YouTube, TikTok, Twitter/X, Facebook, Pinterest, or Threads and posts the real file directly in chat (`👤 Requested by: @you`).

---

## Credits & Links

- **HL AUTO IG Owner:** VAGHELA HANSRAJ SINH
- **GitHub:** https://github.com/hansrajlabsofficial/HL-AUTO-IG
- **Discord:** https://discord.gg/NVFeE5ygF2

© 2026 | Developed by HL-Hansraj-Labs | All Rights Reserved.
