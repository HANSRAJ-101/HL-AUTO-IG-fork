<div align="center">
  <img src="https://i.postimg.cc/pLnrwn1G/HL-AUTO-IG-HL-Hansraj-Labs.gif" alt="HL-AUTO-IG Banner" width="100%" />
  <br /><br />
  <img src="https://i.postimg.cc/1zkGxQHY/HL-AUTO-IG-HL-Hansraj-Labs.png" alt="HL-AUTO-IG Logo" width="120" />
  <h1>HL-AUTO-IG</h1>
  <p>
    <strong>Owner:</strong> VAGHELA HANSRAJ SINH &nbsp;|&nbsp;
    <a href="https://github.com/hansrajlabsofficial/HL-AUTO-IG">GitHub</a> &nbsp;|&nbsp;
    <a href="https://www.instagram.com/hlhansrajlabs/?hl=en">Instagram</a> &nbsp;|&nbsp;
    <a href="https://discord.gg/NVFeE5ygF2">Discord</a>
  </p>
  <p>
    <a href="https://github.com/hansrajlabsofficial/HL-AUTO-IG/stargazers">
      <img src="https://img.shields.io/github/stars/hansrajlabsofficial/HL-AUTO-IG?style=for-the-badge&logo=github&color=E1306C" alt="GitHub Stars" />
    </a>
    <a href="https://github.com/hansrajlabsofficial/HL-AUTO-IG/network/members">
      <img src="https://img.shields.io/github/forks/hansrajlabsofficial/HL-AUTO-IG?style=for-the-badge&logo=github&color=5865F2" alt="GitHub Forks" />
    </a>
    <a href="https://www.instagram.com/hlhansrajlabs/?hl=en">
      <img src="https://img.shields.io/badge/Instagram-%40hlhansrajlabs-E1306C?style=for-the-badge&logo=instagram&logoColor=white" alt="Instagram HL-Hansraj-Labs" />
    </a>
    <a href="https://discord.gg/NVFeE5ygF2">
      <img src="https://img.shields.io/badge/Support-Discord-5865F2?style=for-the-badge&logo=discord&logoColor=white" alt="Discord Support" />
    </a>
  </p>
</div>

A simple, lightweight Discord.js v14 bot that automatically downloads & uploads Instagram Reels/Posts/Stories when links are shared in chat, monitors Instagram profiles, and provides an on-demand `/download` slash command (in Servers & DMs).

## Features

- **Auto-Link Download & Delete** — Whenever anyone posts an Instagram Reel/Post/Story link in the configured channel (`AUTO_REEL_CHANNEL_ID`) or in a DM with the bot, it automatically downloads the real playable video/photo, deletes the raw link message in servers (`AUTO_DELETE_LINK=true`), and posts the media cleanly.
- **`/download`** — Works in Servers and DMs. Downloads real Videos, Reels, Stories, Highlights, Photos, Audio, or Profile Pictures (DP) from Instagram, YouTube, TikTok, Twitter/X, Facebook, Pinterest, and Threads, posting the actual media file inline in Discord.
- **`/autoreel setup`** — Works in Servers and DMs. Sets an Instagram profile or reel URL (and optional server channel) to automatically download and post new reels as playable videos.
- **`/autoreel check` | `status` | `stop`** — Manually trigger a scan, check status, or pause monitoring.
- **`/leaderboard top` | `rank` | `setup` | `reset`** — Top 10 Reels Sharers Leaderboard (1 point per shared reel, level-up tiers, and live auto-updating channel board).
- **`/help`** — Works in Servers and DMs. Displays all features, quick setup guide, and GitHub/Discord support links.
- **Zero-Database Setup** — Persists settings locally in `data/guilds.json` and `data/leaderboard.json`.

## 📸 Screenshots

### Automatic Link Download & Real Video Upload
<img src="./assets/screenshots/auto-download-demo.jpg" alt="Automatic Reel Download Demo" width="100%" />

### DM `/download` Demo (DP, Highlights Video & MP3 Audio)
<img src="./assets/screenshots/dm-download-demo.jpg" alt="DM Download Demo" width="360" />

### Top 10 Reels Sharers Leaderboard
<img src="./assets/screenshots/leaderboard-demo.png" alt="Reels Leaderboard Demo" width="360" />

### `/download` Command Options
| Media Types | Platforms | Quality | Output Format |
| :---: | :---: | :---: | :---: |
| <img src="./assets/screenshots/download-types.png" alt="Media Types" width="200" /> | <img src="./assets/screenshots/download-platforms.png" alt="Platforms" width="200" /> | <img src="./assets/screenshots/download-quality.png" alt="Quality" width="200" /> | <img src="./assets/screenshots/download-format.png" alt="Format" width="200" /> |

## Prerequisites

- **Node.js** 18+
- **yt-dlp** installed and available in PATH (`yt-dlp --version`)
- **ffmpeg** in PATH for merging video/audio streams or converting MP3 audio

## Setup & Hosting

- **Discord Bot Setup:** [BOT_GUIDE.md](./BOT_GUIDE.md)
- **Free 24/7 Hosting (Fork & Deploy on Bot-Hosting.net):** [BOT_HOSTING_GUIDE.md](./BOT_HOSTING_GUIDE.md)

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

## ⭐ Support This Repository

If you find **HL-AUTO-IG** useful:
- Give this repository a **⭐ Star** on GitHub: https://github.com/hansrajlabsofficial/HL-AUTO-IG
- **Fork** the repo to customize or host your own instance: https://github.com/hansrajlabsofficial/HL-AUTO-IG/fork
- **Official Instagram Page (HL-Hansraj-Labs):** https://www.instagram.com/hlhansrajlabs/?hl=en
- **Need setup help, have suggestions, or anything else?** Come to our **Discord** and join my **VC** — let's talk! **Available 24/7:** https://discord.gg/NVFeE5ygF2

---

© 2026 | Developed by HL-Hansraj-Labs | All Rights Reserved.
