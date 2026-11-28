import {
  SlashCommandBuilder,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ApplicationIntegrationType,
  InteractionContextType
} from 'discord.js';
import { BOT_LOGO_URL, BOT_BANNER_URL, COPYRIGHT_FOOTER } from '../utils/branding.js';

const GITHUB_URL = 'https://github.com/hansrajlabsofficial/HL-AUTO-IG';
const FORK_URL = 'https://github.com/hansrajlabsofficial/HL-AUTO-IG/fork';
const DISCORD_URL = 'https://discord.gg/NVFeE5ygF2';
const INSTAGRAM_URL = 'https://www.instagram.com/hlhansrajlabs/?hl=en';

export const data = new SlashCommandBuilder()
  .setName('help')
  .setDescription('View all HL-AUTO-IG features, setup guide, and GitHub support links 📖')
  .setIntegrationTypes(ApplicationIntegrationType.GuildInstall, ApplicationIntegrationType.UserInstall)
  .setContexts(InteractionContextType.Guild, InteractionContextType.BotDM, InteractionContextType.PrivateChannel);

export const execute = async (interaction) => {
  const embed = new EmbedBuilder()
    .setColor(0xE1306C)
    .setTitle('📖 HL-AUTO-IG — Features & Setup Guide')
    .setURL(GITHUB_URL)
    .setThumbnail(BOT_LOGO_URL)
    .setImage(BOT_BANNER_URL)
    .setDescription(
      'Automatic Instagram & Social Media Downloader Bot for **Servers & DMs**.\n' +
        '**Owner:** `VAGHELA HANSRAJ SINH`'
    )
    .addFields(
      {
        name: '⚡ Automatic Features',
        value:
          '• **Auto-Link Download & Delete** — Paste any Instagram Reel/Post/Story link in the configured channel or Bot DM to auto-download & post the real video/photo (auto-deletes raw link in servers).\n' +
          '• **Auto Profile Monitor (`/autoreel`)** — Polls an Instagram profile/reel URL on a schedule and posts new reels automatically.\n' +
          '• **Reels Leaderboard & 10-Reel Alerts (`/leaderboard`)** — Earn **1 point per reel**, unlock tiers, and get automatic congrats leaderboard alerts after every **10 reels**!',
        inline: false
      },
      {
        name: '🛠️ Slash Commands',
        value:
          '• `/download` — Download Video, Reels, Story, Highlights, Photo, MP3 Audio, or DP *(Instagram, YouTube, TikTok, X, Facebook, Pinterest, Threads)* in Servers & DMs.\n' +
          '• `/autoreel setup | check | status | stop` — Configure automatic Instagram profile monitoring.\n' +
          '• `/leaderboard top | rank | setup | reset` — View Top 10 rankings, personal tier, or configure a live leaderboard channel.\n' +
          '• `/help` — Show this guide.',
        inline: false
      },
      {
        name: '🚀 Quick Setup Guide',
        value:
          '1. **Channel Auto-Download:** Set `AUTO_REEL_CHANNEL_ID` in `.env` (or run `/autoreel setup`).\n' +
          '2. **Permissions:** Enable **Message Content Intent** in Developer Portal and grant `Send Messages`, `Manage Messages`, `Attach Files`, and `Embed Links`.\n' +
          '3. **Instagram Auth:** Add `INSTAGRAM_SESSION_ID` in `.env` (or `cookies.txt`) for Stories, Highlights & profiles.\n' +
          '4. **Leaderboard Alerts:** Set `LEADERBOARD_CHANNEL_ID` in `.env` or run `/leaderboard setup`.\n' +
          `5. **Free 24/7 Hosting:** See [BOT_HOSTING_GUIDE.md](${GITHUB_URL}/blob/main/BOT_HOSTING_GUIDE.md) for Bot-Hosting.net setup.`,
        inline: false
      },
      {
        name: '⭐ Support This Repository',
        value:
          'If you find **HL-AUTO-IG** useful:\n' +
          `• Give this repository a **⭐ Star** on GitHub: ${GITHUB_URL}\n` +
          `• **Fork** the repo to customize or host your own instance: ${FORK_URL}\n` +
          `• **Official Instagram (HL-Hansraj-Labs):** ${INSTAGRAM_URL}\n` +
          `• **Need setup help or have suggestions?** Come to our **Discord** and join my **VC** — let's talk! **Available 24/7:** ${DISCORD_URL}`,
        inline: false
      }
    )
    .setFooter({ text: COPYRIGHT_FOOTER })
    .setTimestamp();

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setLabel('⭐ Star on GitHub')
      .setStyle(ButtonStyle.Link)
      .setURL(GITHUB_URL),
    new ButtonBuilder()
      .setLabel('🍴 Fork Repo')
      .setStyle(ButtonStyle.Link)
      .setURL(FORK_URL),
    new ButtonBuilder()
      .setLabel('📸 Instagram')
      .setStyle(ButtonStyle.Link)
      .setURL(INSTAGRAM_URL),
    new ButtonBuilder()
      .setLabel('💬 Support Discord')
      .setStyle(ButtonStyle.Link)
      .setURL(DISCORD_URL)
  );

  return interaction.reply({ embeds: [embed], components: [row] });
};
