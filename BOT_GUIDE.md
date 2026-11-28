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

### Top 10 Reels Leaderboard (`/leaderboard`)
- `/leaderboard top` — Displays the server's **Top 10 Reels Sharers Leaderboard** (1 point per shared reel/media; optional `announce:true` for `@everyone`).
- `/leaderboard rank` — Shows your (or another member's) rank, points, and tier (`Newcomer 🌱` → `Reel Scout 🎬` → `Clip Curator 🎞️` → `Trend Hunter 🔥` → `Viral Master ⚡` → `Reel Legend 👑`).
- `/leaderboard setup` — Posts a live auto-updating Top 10 Leaderboard in a channel (or set `LEADERBOARD_CHANNEL_ID` in `.env` for automatic alerts, including a **congrats leaderboard alert after every 10 reels**).
- `/leaderboard reset` — Resets server leaderboard points.

### Help & Support (`/help`)
- `/help` — Works in Servers and DMs. Shows all features, quick setup guide, and GitHub Star / Fork / Discord support links.

---

## 7. Free Hosting on Bot-Hosting.net (`https://bot-hosting.net/`)

See the dedicated step-by-step fork & deployment guide: **[BOT_HOSTING_GUIDE.md](./BOT_HOSTING_GUIDE.md)**.

### Step 1: Create a Free Node.js Server
1. Go to https://bot-hosting.net/ and log in with your Discord account.
2. Claim your free starter/daily coins from the dashboard.
3. Click **Create Server**, choose **Node.js** as the language/egg, and select the free plan (typically ~256 MB RAM / ~512 MB disk).

### Step 2: Deploy the Code (GitHub or File Upload)
- **Option A — GitHub Auto-Deploy (Recommended):**
  1. Open your server panel → **Startup** tab.
  2. Set **Git Repo Address** to:
     `https://github.com/hansrajlabsofficial/HL-AUTO-IG`
  3. Set **Branch** to `main` and enable **Auto Update** if desired.
- **Option B — Manual Zip Upload:**
  1. Zip the project files (`src/`, `package.json`, `package-lock.json`, `.env.example`) — **do NOT upload `node_modules/`**.
  2. Open **Files** in the panel, upload the `.zip` into the **root directory**, and click **Unarchive / Extract**.

### Step 3: Add `.env` and `cookies.txt`
1. In the panel's **Files** tab, click **New File** and name it `.env` (or copy `.env.example` and rename it).
2. Paste your credentials:
   ```env
   DISCORD_TOKEN=your_bot_token_here
   CLIENT_ID=your_application_id_here
   GUILD_ID=your_server_id_optional

   AUTO_LINK_ENABLED=true
   AUTO_DELETE_LINK=true
   AUTO_REEL_ENABLED=true
   AUTO_REEL_CHANNEL_ID=your_channel_id_here
   CHECK_INTERVAL_SECONDS=60

   INSTAGRAM_SESSION_ID=your_instagram_sessionid_here
   ```
3. *(Optional)* Copy `cookies.txt.example` to `cookies.txt` in the root folder and fill in your Netscape cookies.

### Step 4: Configure the Startup Tab
1. Open the **Startup** tab in your Bot-Hosting.net panel.
2. Set **Main File / Startup File** to:
   `src/index.js`
3. Make sure **Node.js version** is set to **20** or **22** (Node 18+ required).
4. Make sure `npm install` runs (Bot-Hosting installs `package.json` dependencies automatically on boot).

### Step 5: `yt-dlp` & `ffmpeg` on Bot-Hosting.net (Important)
Free Node.js containers on Bot-Hosting.net do not ship `yt-dlp` or `ffmpeg` globally:
- **DP, Photos, Stories, and Highlights** already work via direct HTTP APIs using your `INSTAGRAM_SESSION_ID` / `cookies.txt`.
- **Reels / Videos / YouTube / TikTok** require `yt-dlp` (and `ffmpeg` for merging separate video + audio streams):
  1. Download the standalone Linux binary [`yt-dlp_linux`](https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp_linux) (no Python required).
  2. In the **Files** tab, create a `bin/` folder in the root directory and upload `yt-dlp_linux` as `bin/yt-dlp` (right-click → **Permissions** → set `755` / executable).
  3. Optionally upload a static Linux `ffmpeg` binary to `bin/ffmpeg` (`755`).
  4. The bot automatically detects `./bin/yt-dlp` and `./bin/ffmpeg` (or custom `YTDLP_PATH` / `FFMPEG_PATH` in `.env`).

### Step 6: Start & Check Console
1. Go to the **Console** tab and click **Start**.
2. Wait for `npm install` to finish and confirm you see:
   - `Logged in as ...`
   - `Registered 2 global slash command(s).`
3. Keep an eye on RAM usage (~256 MB on the free tier) and keep Discord's 24 MB file cap in mind.

---

## Credits & Links

- **HL AUTO IG Owner:** VAGHELA HANSRAJ SINH
- **GitHub:** https://github.com/hansrajlabsofficial/HL-AUTO-IG
- **Instagram (HL-Hansraj-Labs):** https://www.instagram.com/hlhansrajlabs/?hl=en
- **Discord:** https://discord.gg/NVFeE5ygF2

© 2026 | Developed by HL-Hansraj-Labs | All Rights Reserved.
