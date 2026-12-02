# Free 24/7 Hosting Guide — Bot-Hosting.net (Fork & Deploy)

This guide explains how to **fork** `HL-AUTO-IG`, which **files to change**, and how to host it for free on **[https://bot-hosting.net/](https://bot-hosting.net/)**.

---

## 1. Create Your Fork on GitHub

1. Open the repository: https://github.com/hansrajlabsofficial/HL-AUTO-IG
2. Click **Fork** (top-right) → **Create fork** under your own GitHub account.
3. Keep `.env` and `cookies.txt` **out of your public fork** (they are already listed in `.gitignore`). Upload those secret files directly inside the Bot-Hosting.net **Files** tab instead.

---

## 2. Files to Change / Add

You do **not** need to edit any code inside `src/`. Only configure these files for your bot:

| File | Action | Purpose |
| :--- | :--- | :--- |
| `.env.example` → `.env` | **Create & fill** | Stores `DISCORD_TOKEN`, `CLIENT_ID`, `GUILD_ID`, `AUTO_REEL_CHANNEL_ID`, and `INSTAGRAM_SESSION_ID`. |
| `cookies.txt.example` → `cookies.txt` | **Optional (recommended)** | Netscape cookies file for `yt-dlp`, Stories, and Highlights (auto-generated if `INSTAGRAM_SESSION_ID` is set in `.env`). |
| `bin/yt-dlp` | **Upload on Linux host** | Standalone [`yt-dlp_linux`](https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp_linux) binary (`chmod 755`) for Reels/Videos/YouTube/TikTok. |
| `bin/ffmpeg` | **Optional upload** | Static Linux `ffmpeg` binary (`chmod 755`) for merging separate video & audio streams. |
| `index.js` / `src/index.js` | **No change needed** | Root `index.js` boots `src/index.js` automatically, so Bot-Hosting.net's default startup file works out of the box. |

---

## 3. Deploy Your Fork on https://bot-hosting.net/

### Step 1: Create a Free Node.js Server
1. Open https://bot-hosting.net/ and log in with Discord.
2. Claim your free coins on the dashboard.
3. Click **Create Server**, select **Node.js**, and choose the free tier (~256 MB RAM / ~512 MB disk).

### Step 2: Connect Your GitHub Fork
1. Open your server panel → **Startup** tab.
2. Under **Git Repo Address**, paste **your fork's URL**:
   `https://github.com/<your-username>/HL-AUTO-IG`
3. Set **Branch** to `main` (and optionally enable **Auto Update** so new pushes pull automatically).
4. Set **Main File / Startup File** to `index.js` (or `src/index.js`).
5. Select **Node.js 20** or **Node.js 22** (Node 18+ required).

*(If you prefer manual upload instead of Git: zip the project without `node_modules/`, upload to **Files**, and click **Unarchive**.)*

### Step 3: Add `.env` (and Optional `cookies.txt` / `bin/`)
1. Go to the **Files** tab in your panel.
2. Click **New File**, name it `.env`, and paste:
   ```env
   DISCORD_TOKEN=your_discord_bot_token_here
   CLIENT_ID=your_discord_application_client_id_here
   GUILD_ID=your_server_id_optional

   AUTO_LINK_ENABLED=true
   AUTO_DELETE_LINK=true
   AUTO_REEL_ENABLED=true
   AUTO_REEL_CHANNEL_ID=your_channel_id_here
   LEADERBOARD_CHANNEL_ID=your_channel_id_here
   AUTO_REEL_LINK=
   CHECK_INTERVAL_SECONDS=60

   INSTAGRAM_SESSION_ID=your_instagram_sessionid_here
   NODE_OPTIONS=--max-old-space-size=160
   ```
   > **Important:** Leave `AUTO_REEL_LINK` blank unless you want to monitor a specific Instagram profile URL (never set `AUTO_REEL_LINK=true`).
3. *(Optional)* Upload or create `cookies.txt` using [cookies.txt.example](./cookies.txt.example) as a template.
4. **No `yt-dlp` needed for Instagram:** Instagram Reels, Videos, Photos, Stories, Highlights, and DPs download natively in Node.js using `INSTAGRAM_SESSION_ID` / `cookies.txt`. *(Only needed for YouTube/TikTok/MP3 audio: upload [`yt-dlp_linux`](https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp_linux) as `bin/yt-dlp` with `755` permissions.)*

### Step 4: Start & Verify
1. Go to the **Console** tab and click **Start**.
2. Confirm dependencies install (`npm install`) and you see:
   - `Logged in as <BotName>#...`
   - `Registered 4 global slash command(s).`
3. Make sure your bot has **Message Content Intent** enabled in the [Discord Developer Portal](https://discord.com/developers/applications) and **Manage Messages** + **Attach Files** permissions in your Discord channel.

---

## Credits & Links

- **HL AUTO IG Owner:** VAGHELA HANSRAJ SINH
- **GitHub:** https://github.com/hansrajlabsofficial/HL-AUTO-IG
- **Instagram (HL-Hansraj-Labs):** https://www.instagram.com/hlhansrajlabs/?hl=en
- **Discord:** https://discord.gg/NVFeE5ygF2

© 2026 | Developed by HL-Hansraj-Labs | All Rights Reserved.
