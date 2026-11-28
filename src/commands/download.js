import {
  SlashCommandBuilder,
  AttachmentBuilder,
  EmbedBuilder,
  ApplicationIntegrationType,
  InteractionContextType
} from 'discord.js';
import { downloadMedia, buildMediaResponse, detectPlatform } from '../services/mediaDownloadService.js';
import { awardReelSharePoints } from '../services/reelsLeaderboardService.js';
import { BOT_LOGO_URL, COPYRIGHT_FOOTER } from '../utils/branding.js';
import { logger } from '../utils/logger.js';

export const data = new SlashCommandBuilder()
  .setName('download')
  .setDescription('Download Videos, Reels, Stories, Highlights, Photos, Audio, or DP from social media 📥')
  .setIntegrationTypes(ApplicationIntegrationType.GuildInstall, ApplicationIntegrationType.UserInstall)
  .setContexts(InteractionContextType.Guild, InteractionContextType.BotDM, InteractionContextType.PrivateChannel)
  .addStringOption((option) =>
    option
      .setName('type')
      .setDescription('Media type: Video, Reels, Story, Highlights, Photo, Audio, or DP')
      .setRequired(true)
      .addChoices(
        { name: 'Video 🎬', value: 'video' },
        { name: 'Reels 🎞️', value: 'reel' },
        { name: 'Story ⏳', value: 'story' },
        { name: 'Highlights 💖', value: 'highlight' },
        { name: 'Photo 🖼️', value: 'photo' },
        { name: 'Audio 🎵', value: 'audio' },
        { name: 'DP / Profile Picture 👤', value: 'dp' }
      )
  )
  .addStringOption((option) =>
    option
      .setName('platform')
      .setDescription('Select platform or Auto Detect')
      .setRequired(true)
      .addChoices(
        { name: 'Auto Detect ⚡', value: 'auto' },
        { name: 'Instagram 📸', value: 'instagram' },
        { name: 'YouTube 🎥', value: 'youtube' },
        { name: 'TikTok 🎵', value: 'tiktok' },
        { name: 'Twitter / X 🐦', value: 'twitter' },
        { name: 'Facebook 📘', value: 'facebook' },
        { name: 'Pinterest 📌', value: 'pinterest' },
        { name: 'Threads 🧵', value: 'threads' }
      )
  )
  .addStringOption((option) =>
    option
      .setName('url')
      .setDescription('Enter the link or profile to download')
      .setRequired(true)
  )
  .addStringOption((option) =>
    option
      .setName('quality')
      .setDescription('Download quality (default: Best / 1080p)')
      .setRequired(false)
      .addChoices(
        { name: 'Best / HD (1080p) ✨', value: 'best' },
        { name: 'Standard (720p) 📺', value: '720p' },
        { name: 'Medium (480p) 📱', value: '480p' },
        { name: 'Data Saver (Smallest File) 💾', value: 'low' }
      )
  )
  .addStringOption((option) =>
    option
      .setName('format')
      .setDescription('Preferred output format (MP4, MP3, JPG)')
      .setRequired(false)
      .addChoices(
        { name: 'Default for Media 📦', value: 'default' },
        { name: 'MP4 Video 🎬', value: 'mp4' },
        { name: 'MP3 Audio 🎵', value: 'mp3' },
        { name: 'JPG Image 🖼️', value: 'jpg' }
      )
  );

async function sendSafeReply(interaction, payload) {
  if (interaction.deferred) {
    return interaction.editReply(payload);
  }
  if (!interaction.replied) {
    return interaction.reply(payload);
  }
  return interaction.followUp(payload);
}

export const execute = async (interaction) => {
  if (!interaction.deferred && !interaction.replied) {
    try {
      await interaction.deferReply();
    } catch (deferErr) {
      logger.warn(`[Download] deferReply warning: ${deferErr.message}`);
    }
  }

  let type = interaction.options.getString('type') || 'video';
  let platform = interaction.options.getString('platform') || 'auto';
  let url = interaction.options.getString('url')?.trim();
  const quality = interaction.options.getString('quality') || 'best';
  const format = interaction.options.getString('format') || 'default';

  if (format === 'mp3') type = 'audio';
  if (format === 'jpg') type = 'photo';

  if (url) {
    url = url.replace(/^url\s*:\s*/i, '').trim();
  }

  if (type === 'dp' && url && !url.startsWith('http')) {
    const cleanUser = url.replace(/^@/, '').trim();
    if (/^[A-Za-z0-9_.-]{1,30}$/.test(cleanUser)) {
      url = `https://www.instagram.com/${cleanUser}/`;
    }
  }

  if (!url || !url.startsWith('http')) {
    const errorEmbed = new EmbedBuilder()
      .setColor(0xFF0055)
      .setTitle('❌ Invalid URL')
      .setThumbnail(BOT_LOGO_URL)
      .setDescription('Please provide a valid HTTP or HTTPS media link or profile!\nExample: `https://www.instagram.com/reel/...`')
      .setFooter({ text: COPYRIGHT_FOOTER });

    return sendSafeReply(interaction, { embeds: [errorEmbed] }).catch(() => {});
  }

  const detected = detectPlatform(url);
  if (platform === 'auto' || !platform) {
    platform = detected || 'instagram';
  } else if (detected && detected !== platform) {
    platform = detected;
  }

  try {
    const result = await downloadMedia({ url, platform, type, quality });

    if (!result.success) {
      const failEmbed = new EmbedBuilder()
        .setColor(0xFF3366)
        .setTitle('⚠️ Media Download Notice')
        .setThumbnail(BOT_LOGO_URL)
        .setDescription(
          `Couldn't extract the ${type} from this link: ${result.error || 'Server error or private media.'}\n\n` +
          `• Make sure the post or account is **public** (or configure cookies).\n` +
          `• Check if the URL is correct and not expired.`
        )
        .setFooter({ text: COPYRIGHT_FOOTER });

      return sendSafeReply(interaction, { embeds: [failEmbed] }).catch(() => {});
    }

    const replyOptions = {
      content: `👤 **Requested by:** <@${interaction.user.id}>`
    };

    if (result.buffer && !result.tooLarge) {
      const isImg = ['image', 'photo', 'dp'].includes(result.type);
      const isAud = result.type === 'audio';
      const extension = isImg ? 'jpg' : (isAud ? 'mp3' : 'mp4');
      const fileAttachment = new AttachmentBuilder(result.buffer, {
        name: result.filename || `download_${Date.now()}.${extension}`
      });
      replyOptions.files = [fileAttachment];
    } else {
      const { embed, row } = buildMediaResponse(result, url, interaction.user);
      replyOptions.embeds = [embed];
      if (row) replyOptions.components = [row];
    }

    try {
      await sendSafeReply(interaction, replyOptions);
    } catch (replyErr) {
      logger.warn(`[Download] Interaction reply failed (${replyErr.message}), sending to channel...`);
      if (interaction.channel) {
        await interaction.channel.send(replyOptions).catch((chErr) =>
          logger.error(`[Download] Direct channel delivery failed: ${chErr.message}`)
        );
      }
    }

    if (interaction.guildId && interaction.user) {
      awardReelSharePoints(interaction.user.id, interaction.guildId, interaction.channel, interaction.client, url).catch(() => {});
    }
  } catch (err) {
    logger.error(`[Download] Execution error: ${err.message}`);
    const errEmbed = new EmbedBuilder()
      .setColor(0xFF0000)
      .setTitle('❌ Download Failed')
      .setThumbnail(BOT_LOGO_URL)
      .setDescription('Could not download this media. Please ensure the link is valid and public, then try again.')
      .setFooter({ text: COPYRIGHT_FOOTER });

    await sendSafeReply(interaction, { embeds: [errEmbed] }).catch(() => {});
  }
};
