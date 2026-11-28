# HL-AUTO-IG

Join our Discord: https://discord.gg/NVFeE5ygF2

A simple, lightweight Discord.js v14 bot that automatically downloads & uploads Instagram Reels/Posts/Stories when links are shared in chat, monitors Instagram profiles, and provides an on-demand `/download` slash command (in Servers & DMs).

## Features

- **Auto-Link Download** — Whenever anyone posts an Instagram Reel/Post/Story link in the configured channel (`AUTO_REEL_CHANNEL_ID`) or in a DM with the bot, it automatically downloads and uploads the real playable video/photo.
- **`/download`** — Works in Servers and DMs. Downloads real Videos, Reels, Stories, Highlights, Photos, Audio, or Profile Pictures (DP) from Instagram, YouTube, TikTok, Twitter/X, Facebook, Pinterest, and Threads, posting the actual media file inline in Discord.
- **`/autoreel setup`** — Works in Servers and DMs. Sets an Instagram profile or reel URL (and optional server channel) to automatically download and post new reels as playable videos.
- **`/autoreel check` | `status` | `stop`** — Manually trigger a scan, check status, or pause monitoring.
- **Zero-Database Setup** — Persists guild settings locally in `data/guilds.json`.

## Prerequisites

- **Node.js** 18+ (tested on v24)
- **yt-dlp** installed and available in PATH (`yt-dlp --version`)
- *(Optional)* **ffmpeg** in PATH for merging separate video/audio streams or converting MP3 audio

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Create `.env` from `.env.example`:
   ```bash
   cp .env.example .env
   ```
   Fill in `DISCORD_TOKEN` and `CLIENT_ID`.
   *(Optional)* Add `INSTAGRAM_SESSION_ID` or `INSTAGRAM_COOKIE` (or place a Netscape `cookies.txt` in the project root) for authenticated downloads.

3. Start the bot:
   ```bash
   npm start
   ```
