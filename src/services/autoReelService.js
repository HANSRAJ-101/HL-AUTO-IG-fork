import axios from 'axios';
import fs from 'fs';
import { spawn } from 'child_process';
import {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  AttachmentBuilder,
  PermissionsBitField
} from 'discord.js';
import { getGuildConfig, saveGuildConfig, getAllGuildConfigs } from '../utils/configStore.js';
import {
  fetchInstagram,
  ensureCookiesFile,
  getEnvCookieHeader,
  getYtDlpBinary,
  DISCORD_MAX_FILE_BYTES,
  DEFAULT_USER_AGENT
} from './mediaDownloadService.js';
import { awardReelSharePoints } from './reelsLeaderboardService.js';
import { logger } from '../utils/logger.js';

const CHECK_INTERVAL_MS = Math.max(15, Number(process.env.CHECK_INTERVAL_SECONDS || 60)) * 1000;
const BRAND_FOOTER = '© 2026 | Developed by HL-Hansraj-Labs | All Rights Reserved.';

let monitorIntervalId = null;
const isScanningMap = new Map();

/**
 * Extracts username, shortcode, and link type from an Instagram profile or reel URL.
 * @param {string} url
 * @returns {{ type: 'reel'|'profile'|'unknown', username: string|null, shortcode: string|null, cleanUrl: string }}
 */
export function parseInstagramLink(url) {
  if (!url || typeof url !== 'string') {
    return { type: 'unknown', username: null, shortcode: null, cleanUrl: '' };
  }

  const clean = url.trim().replace(/[?#].*$/, '');

  // Support plain @username or username
  if (!clean.includes('/') && !clean.includes('http')) {
    const plainUser = clean.replace(/^@/, '').trim();
    if (/^[A-Za-z0-9_.]{1,30}$/.test(plainUser)) {
      return {
        type: 'profile',
        username: plainUser,
        shortcode: null,
        cleanUrl: `https://www.instagram.com/${plainUser}/`
      };
    }
  }

  const reelMatch = clean.match(/(?:instagram\.com|instagr\.am)\/(?:reel|reels|p|tv)\/([A-Za-z0-9_-]+)/i);
  if (reelMatch) {
    return {
      type: 'reel',
      shortcode: reelMatch[1],
      username: null,
      cleanUrl: `https://www.instagram.com/reel/${reelMatch[1]}/`
    };
  }

  const profileMatch = clean.match(/(?:instagram\.com|instagr\.am)\/([A-Za-z0-9_.]+)/i);
  if (profileMatch) {
    const rawUser = profileMatch[1];
    if (!['explore', 'reels', 'p', 'reel', 'stories', 'direct', 'accounts', 'api', 'j'].includes(rawUser.toLowerCase())) {
      return {
        type: 'profile',
        username: rawUser,
        shortcode: null,
        cleanUrl: `https://www.instagram.com/${rawUser}/`
      };
    }
  }

  return { type: 'unknown', username: null, shortcode: null, cleanUrl: clean };
}

/**
 * Fetches recent reels from Graph API, yt-dlp profile playlist, or Instagram web profile API.
 * @param {string} sourceUrl
 * @returns {Promise<Array<{ shortcode: string, url: string, title?: string, caption?: string, sender?: string }>>}
 */
export async function fetchRecentReels(sourceUrl) {
  const parsed = parseInstagramLink(sourceUrl);

  if (parsed.type === 'reel' && parsed.shortcode) {
    return [{
      shortcode: parsed.shortcode,
      url: parsed.cleanUrl,
      title: 'Instagram Reel',
      caption: 'Direct Instagram Reel'
    }];
  }

  const results = [];
  const seenShortcodes = new Set();
  const username = parsed.username;

  const addReel = (code, caption = 'New Instagram Reel', sender = null, title = null) => {
    if (!code || seenShortcodes.has(code)) return;
    seenShortcodes.add(code);
    results.push({
      shortcode: code,
      url: `https://www.instagram.com/reel/${code}/`,
      title: title || 'Instagram Reel',
      caption,
      sender
    });
  };

  // Strategy 0: Official Instagram Graph API
  const graphToken = process.env.INSTAGRAM_ACCESS_TOKEN || process.env.INSTAGRAM_GRAPH_TOKEN;
  if (graphToken && graphToken.trim()) {
    try {
      const graphRes = await axios.get('https://graph.instagram.com/me/media', {
        params: {
          fields: 'id,caption,media_type,media_url,permalink,thumbnail_url,timestamp',
          access_token: graphToken.trim(),
          limit: 10
        },
        timeout: 10000
      });
      const mediaList = graphRes.data?.data || [];
      for (const item of mediaList) {
        const permalink = item.permalink || '';
        const shortcodeMatch = permalink.match(/(?:reel|reels|p)\/([A-Za-z0-9_-]+)/i);
        const code = shortcodeMatch ? shortcodeMatch[1] : item.id;
        if (code) {
          addReel(code, item.caption || 'New media via Instagram Graph API', username || null, 'Instagram Official API');
        }
      }
      if (results.length > 0) return results;
    } catch (graphErr) {
      logger.debug(`[AutoReel] Instagram Graph API notice: ${graphErr.message}`);
    }
  }

  // Strategy 1: yt-dlp flat-playlist extraction for Instagram profile reels
  const cookieFile = ensureCookiesFile();
  try {
    const targetProfileUrl =
      parsed.type === 'profile' && username
        ? `https://www.instagram.com/${username}/reels/`
        : sourceUrl;

    const ytDlpResult = await new Promise((resolve) => {
      const args = [
        '--flat-playlist',
        '--playlist-end', '5',
        '--dump-single-json',
        '--no-warnings',
        '--skip-download'
      ];

      if (cookieFile && fs.existsSync(cookieFile)) {
        args.push('--cookies', cookieFile);
      }
      args.push(targetProfileUrl);

      const proc = spawn(getYtDlpBinary(), args, { windowsHide: true });
      let stdout = '';

      proc.stdout.on('data', (d) => { stdout += d; });
      const timer = setTimeout(() => {
        try { proc.kill(); } catch (_) {}
        resolve(null);
      }, 15000);

      proc.on('close', (code) => {
        clearTimeout(timer);
        if (code === 0 && stdout.trim()) {
          try {
            resolve(JSON.parse(stdout));
          } catch {
            resolve(null);
          }
        } else {
          resolve(null);
        }
      });
      proc.on('error', () => {
        clearTimeout(timer);
        resolve(null);
      });
    });

    if (ytDlpResult && Array.isArray(ytDlpResult.entries)) {
      for (const entry of ytDlpResult.entries) {
        const id = entry.id || entry.url?.match(/(?:reel|p)\/([A-Za-z0-9_-]+)/)?.[1];
        if (id) addReel(id, entry.description || entry.title || '', username || null);
      }
    }
  } catch (err) {
    logger.debug(`[AutoReel] yt-dlp extraction notice: ${err.message}`);
  }

  if (results.length > 0) return results;

  // Strategy 2: Instagram mobile username feed + web_profile_info API fallback (works without yt-dlp)
  if (username) {
    const cookieHeader = getEnvCookieHeader();
    if (cookieHeader) {
      try {
        const mobRes = await axios.get(
          `https://i.instagram.com/api/v1/feed/user/${encodeURIComponent(username)}/username/?count=10`,
          {
            headers: {
              'User-Agent':
                'Instagram 269.0.0.18.75 Android (33/13; 480dpi; 1080x2400; samsung; SM-G991B; o1s; exynos2100; en_US; 443292437)',
              'X-IG-App-ID': '936619743392459',
              'X-ASBD-ID': '129477',
              'Cookie': cookieHeader
            },
            timeout: 10000
          }
        );
        const items = mobRes.data?.items || [];
        for (const item of items) {
          if (item?.code && (item?.media_type === 2 || item?.video_versions?.length)) {
            addReel(item.code, item.caption?.text || '', username);
          }
          if (results.length >= 5) break;
        }
        if (results.length > 0) return results;
      } catch (err) {
        logger.debug(`[AutoReel] mobile feed fallback notice: ${err.message}`);
      }
    }

    try {
      const headers = {
        'User-Agent': DEFAULT_USER_AGENT,
        'X-IG-App-ID': '936619743392459',
        'Accept': '*/*'
      };
      if (cookieHeader) headers.Cookie = cookieHeader;

      const apiRes = await axios.get(
        `https://i.instagram.com/api/v1/users/web_profile_info/?username=${encodeURIComponent(username)}`,
        { headers, timeout: 10000 }
      );
      const edges = apiRes.data?.data?.user?.edge_owner_to_timeline_media?.edges || [];
      for (const edge of edges.slice(0, 5)) {
        const node = edge?.node;
        if (node?.shortcode && node?.is_video) {
          const caption = node.edge_media_to_caption?.edges?.[0]?.node?.text || '';
          addReel(node.shortcode, caption, username);
        }
      }
    } catch (err) {
      logger.debug(`[AutoReel] web_profile_info fallback notice: ${err.message}`);
    }
  }

  return results;
}

/**
 * Resolves the Discord send target (Guild text channel or Bot DM user).
 * @param {import('discord.js').Client} client
 * @param {object} config
 * @returns {Promise<{ send: Function, label: string }|null>}
 */
async function resolveDeliveryTarget(client, config) {
  if (!client || !config) return null;

  if (config.targetType === 'dm' && config.dmUserId) {
    const user = await client.users.fetch(config.dmUserId).catch(() => null);
    if (!user) {
      logger.warn(`[AutoReel] Target DM user ${config.dmUserId} not found.`);
      return null;
    }
    return {
      send: (payload) => user.send(payload),
      label: `DM (@${user.username})`
    };
  }

  if (!config.autoReelChannelId) return null;

  const channel = await client.channels.fetch(config.autoReelChannelId).catch(() => null);
  if (!channel || !channel.isTextBased()) {
    logger.warn(`[AutoReel] Target channel ${config.autoReelChannelId} not found or not text-based.`);
    return null;
  }

  const me = channel.guild?.members.me;
  if (me && !channel.permissionsFor(me)?.has(PermissionsBitField.Flags.SendMessages)) {
    logger.warn(`[AutoReel] Missing SendMessages permission in channel ${channel.name} (${config.autoReelChannelId}).`);
    return null;
  }

  return {
    send: (payload) => channel.send(payload),
    label: `#${channel.name || config.autoReelChannelId} (${config.autoReelChannelId})`
  };
}

/**
 * Downloads the real reel video and posts it cleanly to Discord (Guild channel or DM).
 * Falls back to an embed + link only when the file is >24MB or cannot be downloaded.
 */
export async function relayReelToChannel(client, channelIdOrConfig, reel) {
  if (!client || !channelIdOrConfig || !reel) return false;

  const config =
    typeof channelIdOrConfig === 'string'
      ? { targetType: 'guild', autoReelChannelId: channelIdOrConfig }
      : channelIdOrConfig;

  try {
    const target = await resolveDeliveryTarget(client, config);
    if (!target) return false;

    let media = null;
    try {
      media = await fetchInstagram(reel.url, 'video', 'best');
    } catch (mediaErr) {
      logger.warn(`[AutoReel] Media download notice for ${reel.shortcode} (${mediaErr.message})`);
    }

    if (media && media.success && media.buffer && !media.tooLarge && media.buffer.length <= DISCORD_MAX_FILE_BYTES) {
      const isImg = ['image', 'photo', 'dp'].includes(media.type);
      const ext = isImg ? 'jpg' : 'mp4';
      const headerLine = reel.sender
        ? `🎬 **Auto Reel** • **@${reel.sender}**`
        : `🎬 **Auto Reel**`;

      await target.send({
        content: headerLine,
        files: [
          new AttachmentBuilder(media.buffer, {
            name: media.filename || `reel_${reel.shortcode}.${ext}`
          })
        ]
      });

      logger.info(`[AutoReel] Posted real video reel ${reel.shortcode} to ${target.label}`);
      return true;
    }

    const cleanCaption = (reel.caption || reel.title || '')
      .replace(/#\S+/g, '')
      .trim();
    const shortCaption = cleanCaption.length > 300
      ? `${cleanCaption.slice(0, 297)}...`
      : cleanCaption || 'New reel detected!';

    const embedFields = [
      { name: '🔗 Source Link', value: `[Watch on Instagram](${reel.url})`, inline: true },
      { name: '🆔 Reel ID', value: `\`${reel.shortcode}\``, inline: true }
    ];
    if (reel.sender) {
      embedFields.push({ name: '👤 Account', value: `@${reel.sender}`, inline: true });
    }

    const embed = new EmbedBuilder()
      .setTitle(reel.title ? `📹 ${reel.title}` : '📹 New Instagram Reel')
      .setURL(reel.url)
      .setDescription(shortCaption)
      .setColor(0xE1306C)
      .addFields(embedFields)
      .setFooter({ text: BRAND_FOOTER })
      .setTimestamp();

    if (media?.thumbnailUrl) {
      embed.setImage(media.thumbnailUrl);
    }

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setLabel('Watch on Instagram ↗️')
        .setStyle(ButtonStyle.Link)
        .setURL(media?.mediaUrl || reel.url)
    );

    await target.send({
      content: reel.sender
        ? `🎬 **Auto Reel (@${reel.sender}):** <${reel.url}>`
        : `🎬 **Auto Reel:** <${reel.url}>`,
      embeds: [embed],
      components: [row]
    });

    logger.info(`[AutoReel] Relayed fallback link for reel ${reel.shortcode} to ${target.label}`);
    return true;
  } catch (err) {
    logger.error(`[AutoReel] Failed to relay reel ${reel.shortcode}: ${err.message}`);
    return false;
  }
}

/**
 * Scans a specific target's configured Instagram source and posts any newly detected reels.
 */
export async function checkAndRelayGuild(targetId, client, isManual = false, passedConfig = null) {
  if (isScanningMap.get(targetId)) {
    return { success: false, count: 0, message: 'A scan is already in progress.' };
  }

  isScanningMap.set(targetId, true);

  try {
    const config = passedConfig || getGuildConfig(targetId);
    const hasDestination = config?.targetType === 'dm' ? Boolean(config.dmUserId) : Boolean(config?.autoReelChannelId);
    if (!config || !config.autoReelEnabled || !config.autoReelLink || !hasDestination) {
      return { success: false, count: 0, message: 'Auto Reel Post is not configured or enabled.' };
    }

    const postedIds = new Set(Array.isArray(config.autoReelPostedIds) ? config.autoReelPostedIds : []);
    const recent = await fetchRecentReels(config.autoReelLink);

    if (!recent || recent.length === 0) {
      return {
        success: true,
        count: 0,
        message: 'Monitored link is active, but no new public reels were retrieved at this time.'
      };
    }

    let postedCount = 0;
    const unposted = recent.filter((r) => !postedIds.has(r.shortcode));
    const candidates = unposted.slice(0, 3);

    for (const reel of candidates) {
      const relayed = await relayReelToChannel(client, config, reel);
      if (relayed) {
        postedIds.add(reel.shortcode);
        postedCount++;

        if (config.targetType !== 'dm') {
          const creditUserId = config.setupByUserId || client.user?.id;
          const channelObj = config.autoReelChannelId
            ? await client.channels.fetch(config.autoReelChannelId).catch(() => null)
            : null;
          if (creditUserId) {
            await awardReelSharePoints(creditUserId, targetId, channelObj, client, reel.url).catch(() => {});
          }
        }
      }
    }

    config.autoReelPostedIds = Array.from(postedIds).slice(-100);
    config.autoReelLastChecked = Date.now();
    saveGuildConfig(targetId, config);

    return {
      success: true,
      count: postedCount,
      message: `Scan complete. Posted ${postedCount} new reel(s).`
    };
  } catch (err) {
    logger.error(`[AutoReel] Error scanning ${targetId}: ${err.message}`);
    return { success: false, count: 0, message: `Scan error: ${err.message}` };
  } finally {
    isScanningMap.delete(targetId);
  }
}

/**
 * Auto-configures guilds from .env (`AUTO_REEL_LINK` + `AUTO_REEL_CHANNEL_ID`) if set.
 */
export async function autoConfigureReelFromEnv(client) {
  try {
    const envLink = (process.env.AUTO_REEL_LINK || '').trim();
    const envChannelRaw = (process.env.AUTO_REEL_CHANNEL || process.env.AUTO_REEL_CHANNEL_ID || '').trim();
    const rawStatus = process.env.AUTO_REEL_STATUS ?? process.env.AUTO_REEL_ENABLED;
    const envEnabled = rawStatus !== undefined ? String(rawStatus).toLowerCase() !== 'false' : true;

    if (!envLink || !envChannelRaw || !client?.guilds) return;
    if (/^(true|false|null|undefined)$/i.test(envLink)) {
      logger.warn(`[AutoReel] Ignoring invalid AUTO_REEL_LINK="${envLink}". Set it to an Instagram profile/reel URL or leave it blank.`);
      return;
    }

    for (const [guildId, guild] of client.guilds.cache) {
      let targetChannelId = null;
      if (/^\d{17,20}$/.test(envChannelRaw)) {
        if (guild.channels?.cache.has(envChannelRaw)) targetChannelId = envChannelRaw;
      } else {
        const cleanName = envChannelRaw.replace(/^#/, '').toLowerCase();
        const found = guild.channels?.cache.find((c) => c.name.toLowerCase() === cleanName && c.isTextBased());
        if (found) targetChannelId = found.id;
      }

      if (targetChannelId) {
        const config = getGuildConfig(guildId);
        config.guildId = guildId;
        config.autoReelEnabled = envEnabled;
        config.autoReelLink = envLink;
        config.autoReelChannelId = targetChannelId;
        saveGuildConfig(guildId, config);
        logger.info(`[AutoReel] Configured from .env for ${guild.name}: channel=${targetChannelId}, enabled=${envEnabled}`);
      }
    }
  } catch (err) {
    logger.debug(`[AutoReel] Auto-configure error: ${err.message}`);
  }
}

/**
 * Starts the background monitor loop.
 */
export function startAutoReelMonitor(client) {
  if (monitorIntervalId) {
    clearInterval(monitorIntervalId);
  }

  logger.info(`[AutoReel] Background Instagram Reel Monitor started (interval: ${CHECK_INTERVAL_MS / 1000}s).`);

  const runCycle = async () => {
    try {
      if (!client || !client.isReady || !client.isReady()) return;
      const allConfigs = getAllGuildConfigs();
      for (const [targetId, config] of Object.entries(allConfigs)) {
        try {
          const hasDestination = config?.targetType === 'dm' ? Boolean(config.dmUserId) : Boolean(config?.autoReelChannelId);
          if (config?.autoReelEnabled && config?.autoReelLink && hasDestination) {
            await checkAndRelayGuild(targetId, client, false, config);
          }
        } catch (_) {}
      }
    } catch (err) {
      logger.error(`[AutoReel] Monitor loop error: ${err.message}`);
    }
  };

  (async () => {
    await autoConfigureReelFromEnv(client);
    await runCycle();
  })().catch(() => {});

  monitorIntervalId = setInterval(runCycle, CHECK_INTERVAL_MS);
}

/**
 * Stops the background loop.
 */
export function stopAutoReelMonitor() {
  if (monitorIntervalId) {
    clearInterval(monitorIntervalId);
    monitorIntervalId = null;
  }
}
