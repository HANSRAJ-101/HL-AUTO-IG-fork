import { AttachmentBuilder, PermissionsBitField } from 'discord.js';
import { downloadMedia, buildMediaResponse } from './mediaDownloadService.js';
import { awardReelSharePoints } from './reelsLeaderboardService.js';
import { getGuildConfig } from '../utils/configStore.js';
import { logger } from '../utils/logger.js';

const INSTAGRAM_MEDIA_URL_REGEX =
  /https?:\/\/(?:www\.)?(?:instagram\.com|instagr\.am)\/(?:reel|reels|p|tv|stories)\/[^\s<>()]+/gi;

const recentlyProcessed = new Map(); // channelId:url -> timestamp

function isChannelAllowed(message) {
  if (String(process.env.AUTO_LINK_ENABLED ?? 'true').toLowerCase() === 'false') {
    return false;
  }

  // Always allow in Bot DMs
  if (!message.guildId) {
    return true;
  }

  const envGuildId = (process.env.GUILD_ID || '').trim();
  const envChannelId = (process.env.AUTO_REEL_CHANNEL_ID || '').trim();
  const guildConfig = getGuildConfig(message.guildId);
  const configuredChannelId = guildConfig?.autoReelChannelId || envChannelId;

  if (envGuildId && message.guildId !== envGuildId && !guildConfig?.autoReelChannelId) {
    return false;
  }

  if (configuredChannelId) {
    return message.channelId === configuredChannelId;
  }

  return true;
}

async function tryDeleteUserLinkMessage(message) {
  if (!message.guildId) return; // Bots cannot delete user messages in DMs
  if (String(process.env.AUTO_DELETE_LINK ?? 'true').toLowerCase() === 'false') return;

  try {
    const me = message.guild?.members.me;
    if (me && !message.channel.permissionsFor(me)?.has(PermissionsBitField.Flags.ManageMessages)) {
      logger.warn(`[AutoLink] Missing ManageMessages permission in #${message.channel?.name || message.channelId} to auto-delete link.`);
      return;
    }
    await message.delete();
  } catch (err) {
    logger.debug(`[AutoLink] Could not delete link message: ${err.message}`);
  }
}

/**
 * Automatically downloads Instagram reel/post/story links posted in chat,
 * deletes the original link message (in servers), shows download/upload progress,
 * and posts the real media attachment cleanly.
 * @param {import('discord.js').Message} message
 */
export async function handleAutoLinkMessage(message) {
  if (!message || message.author?.bot) return;
  if (!message.content) return;
  if (!isChannelAllowed(message)) return;

  const matches = message.content.match(INSTAGRAM_MEDIA_URL_REGEX);
  if (!matches || matches.length === 0) return;

  const uniqueUrls = [...new Set(matches.map((u) => u.replace(/[)>.,!?]+$/, '')))].slice(0, 3);
  const now = Date.now();
  let deletedOriginal = false;

  for (const rawUrl of uniqueUrls) {
    const cleanKey = `${message.channelId}:${rawUrl.replace(/\?.*$/, '')}`;
    const lastSeen = recentlyProcessed.get(cleanKey);
    if (lastSeen && now - lastSeen < 30_000) continue;
    recentlyProcessed.set(cleanKey, now);

    if (recentlyProcessed.size > 200) {
      const oldestKey = recentlyProcessed.keys().next().value;
      recentlyProcessed.delete(oldestKey);
    }

    const type = /\/stories\//i.test(rawUrl) ? 'story' : 'video';
    let statusMsg = null;

    try {
      statusMsg = await message.channel.send('⏳ **Downloading from Instagram...**').catch(() => null);

      const result = await downloadMedia({
        url: rawUrl,
        platform: 'instagram',
        type,
        quality: 'best'
      });

      if (!result || !result.success) {
        logger.warn(`[AutoLink] Failed to download ${rawUrl}: ${result?.error || 'Unknown error'}`);
        if (statusMsg) {
          await statusMsg
            .edit(`⚠️ Couldn't download this Instagram link (${result?.error || 'private or unavailable'}).`)
            .catch(() => {});
          setTimeout(() => statusMsg.delete().catch(() => {}), 8000);
        }
        continue;
      }

      // Delete original link message once download succeeds (once per message)
      if (!deletedOriginal) {
        deletedOriginal = true;
        await tryDeleteUserLinkMessage(message);
      }

      if (statusMsg) {
        await statusMsg.edit('📤 **Uploading...**').catch(() => {});
      }

      const payload = {
        content: `👤 **Requested by:** <@${message.author.id}>`
      };

      if (result.buffer && !result.tooLarge) {
        const isImg = ['image', 'photo', 'dp'].includes(result.type);
        const isAud = result.type === 'audio';
        const ext = isImg ? 'jpg' : isAud ? 'mp3' : 'mp4';

        payload.files = [
          new AttachmentBuilder(result.buffer, {
            name: result.filename || `instagram_${Date.now()}.${ext}`
          })
        ];
      } else {
        const { embed, row } = buildMediaResponse(result, rawUrl, message.author);
        payload.embeds = [embed];
        if (row) payload.components = [row];
      }

      if (statusMsg) {
        try {
          await statusMsg.edit(payload);
        } catch {
          await statusMsg.delete().catch(() => {});
          await message.channel.send(payload);
        }
      } else {
        await message.channel.send(payload);
      }

      logger.info(`[AutoLink] Downloaded & uploaded ${rawUrl} for ${message.author.tag} in ${message.channelId}`);

      if (message.guildId) {
        awardReelSharePoints(message.author.id, message.guildId, message.channel, message.client, rawUrl).catch(() => {});
      }
    } catch (err) {
      logger.error(`[AutoLink] Error handling ${rawUrl}: ${err.message}`);
      if (statusMsg) {
        await statusMsg.delete().catch(() => {});
      }
    }
  }
}
