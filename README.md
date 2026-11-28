<div align="center">
  <img src="https://i.postimg.cc/pLnrwn1G/HL-AUTO-IG-HL-Hansraj-Labs.gif" alt="HL-AUTO-IG Banner" width="100%" />
  <br /><br />
  <img src="https://i.postimg.cc/1zkGxQHY/HL-AUTO-IG-HL-Hansraj-Labs.png" alt="HL-AUTO-IG Logo" width="120" />
  <h1>HL-AUTO-IG</h1>
  <p>
    <strong>Owner:</strong> VAGHELA HANSRAJ SINH &nbsp;|&nbsp;
    <a href="https://github.com/hansrajlabsofficial/HL-AUTO-IG">GitHub</a> &nbsp;|&nbsp;
    <a href="https://discord.gg/NVFeE5ygF2">Discord</a>
  </p>
</div>

A simple, lightweight Discord.js v14 bot that automatically downloads & uploads Instagram Reels/Posts/Stories when links are shared in chat, monitors Instagram profiles, and provides an on-demand `/download` slash command (in Servers & DMs).

## Features

- **Auto-Link Download & Delete** — Whenever anyone posts an Instagram Reel/Post/Story link in the configured channel (`AUTO_REEL_CHANNEL_ID`) or in a DM with the bot, it automatically downloads the real playable video/photo, deletes the raw link message in servers (`AUTO_DELETE_LINK=true`), and posts the media cleanly.
- **`/download`** — Works in Servers and DMs. Downloads real Videos, Reels, Stories, Highlights, Photos, Audio, or Profile Pictures (DP) from Instagram, YouTube, TikTok, Twitter/X, Facebook, Pinterest, and Threads, posting the actual media file inline in Discord.
- **`/autoreel setup`** — Works in Servers and DMs. Sets an Instagram profile or reel URL (and optional server channel) to automatically download and post new reels as playable videos.
- **`/autoreel check` | `status` | `stop`** — Manually trigger a scan, check status, or pause monitoring.
- **Zero-Database Setup** — Persists settings locally in `data/guilds.json`.

## Prerequisites

- **Node.js** 18+
- **yt-dlp** installed and available in PATH (`yt-dlp --version`)
- **ffmpeg** in PATH for merging video/audio streams or converting MP3 audio

## Setup & Hosting

See [BOT_GUIDE.md](./BOT_GUIDE.md) for the complete Discord Developer Portal setup and the **free 24/7 hosting guide on [Bot-Hosting.net](https://bot-hosting.net/)**.

1. Install dependencies:
   ```bash
   npm install
   ```

2. Create `.env` from `.env.example`:
   ```bash
   cp .env.example .env
   ```
   Fill in `DISCORD_TOKEN` and `CLIENT_ID`.
   *(Optional)* Add `INSTAGRAM_SESSION_ID` or `INSTAGRAM_COOKIE` in `.env`, or copy `cookies.txt.example` to `cookies.txt` with your cookies for authenticated downloads, Stories, and Highlights.

3. Start the bot:
   ```bash
   npm start
   ```

---

© 2026 | Developed by HL-Hansraj-Labs | All Rights Reserved.
