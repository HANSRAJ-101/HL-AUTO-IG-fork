import fs from 'fs';
import path from 'path';
import { EmbedBuilder } from 'discord.js';
import { BOT_LOGO_URL, COPYRIGHT_FOOTER } from '../utils/branding.js';
import { logger } from '../utils/logger.js';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const LEADERBOARD_FILE = path.join(DATA_DIR, 'leaderboard.json');

export const recentAwardedReels = new Map(); // `${userId}:${cleanUrl}` -> timestamp

const RANKS = [
  { min: 100, label: 'Reel Legend 👑' },
  { min: 50, label: 'Viral Master ⚡' },
  { min: 25, label: 'Trend Hunter 🔥' },
  { min: 10, label: 'Clip Curator 🎞️' },
  { min: 3, label: 'Reel Scout 🎬' },
  { min: 0, label: 'Newcomer 🌱' }
];

const RANK_MEDALS = ['🥇', '🥈', '🥉', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣', '🔟'];

function ensureStore() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(LEADERBOARD_FILE)) {
    fs.writeFileSync(LEADERBOARD_FILE, '{}', 'utf8');
  }
}

function readAll() {
  ensureStore();
  try {
    return JSON.parse(fs.readFileSync(LEADERBOARD_FILE, 'utf8') || '{}');
  } catch {
    return {};
  }
}

function writeAll(data) {
  ensureStore();
  fs.writeFileSync(LEADERBOARD_FILE, JSON.stringify(data, null, 2), 'utf8');
}

export function getGuildLeaderboardData(guildId) {
  const all = readAll();
  return {
    users: {},
    channelId: null,
    messageId: null,
    ...(all[guildId] || {})
  };
}

export function saveGuildLeaderboardData(guildId, data) {
  const all = readAll();
  all[guildId] = data;
  writeAll(all);
  return all[guildId];
}

export function getRankForPoints(points) {
  for (const tier of RANKS) {
    if (points >= tier.min) return tier.label;
  }
  return 'Newcomer 🌱';
}

export function getNextRankInfo(points) {
  const ascending = [...RANKS].reverse();
  for (const tier of ascending) {
    if (points < tier.min) {
      return { nextLabel: tier.label, needed: tier.min - points };
    }
  }
  return null;
}

/**
 * Builds the Top 10 Reels Sharers Leaderboard embed.
 */
export function buildLeaderboardEmbed(guildId) {
  const data = getGuildLeaderboardData(guildId);
  const sorted = Object.entries(data.users || {})
    .map(([userId, info]) => ({
      userId,
      points: Number(info?.points || 0),
      lastUpdated: Number(info?.lastUpdated || 0)
    }))
    .filter((u) => u.points > 0)
    .sort((a, b) => b.points - a.points || a.lastUpdated - b.lastUpdated)
    .slice(0, 10);

  const rankingLines =
    sorted.length > 0
      ? sorted
          .map((u, idx) => {
            const medal = RANK_MEDALS[idx] || `#${idx + 1}`;
            const rankBadge = getRankForPoints(u.points);
            const ptWord = u.points === 1 ? 'point' : 'points';
            return `${medal} <@${u.userId}> — **${u.points} ${ptWord}** • \`${rankBadge}\``;
          })
          .join('\n')
      : '*No reels shared yet! Post an Instagram link or use `/download` to claim #1!*';

  return new EmbedBuilder()
    .setColor(0xE1306C)
    .setTitle('🎞️ Top 10 Reels Sharers Leaderboard')
    .setThumbnail(BOT_LOGO_URL)
    .setDescription(
      '**🏆 Server Reel Sharing Rankings (1 Point Per Reel)**\n' +
        'Share your favorite reels, videos, or posts to earn points, level up, and climb the Top 10!'
    )
    .addFields({
      name: '🌟 Top 10 Ranking',
      value: rankingLines
    })
    .setFooter({
      text: `HL-AUTO-IG Reels Leaderboard • 1 Point Per Reel • ${COPYRIGHT_FOOTER}`
    })
    .setTimestamp();
}

/**
 * Refreshes the configured live leaderboard message in a guild, if one is set up.
 */
export async function updateLiveLeaderboard(guildId, client) {
  if (!guildId || !client) return;
  const data = getGuildLeaderboardData(guildId);
  const targetChannelId = data.channelId || (process.env.LEADERBOARD_CHANNEL_ID || '').trim() || null;
  if (!targetChannelId) return;

  try {
    const channel = await client.channels.fetch(targetChannelId).catch(() => null);
    if (!channel || !channel.isTextBased()) return;

    const embed = buildLeaderboardEmbed(guildId);

    if (data.messageId) {
      const existing = await channel.messages.fetch(data.messageId).catch(() => null);
      if (existing) {
        await existing.edit({ embeds: [embed] });
        return;
      }
    }

    const pingEveryone = String(process.env.LEADERBOARD_PING_EVERYONE ?? 'false').toLowerCase() === 'true';
    const headerContent = pingEveryone
      ? '@everyone 📢 **You can also participate! Send Instagram reels and post URL for automatic download! 🎞️✨**'
      : '📢 **You can also participate! Send Instagram reels and post URL for automatic download! 🎞️✨**';

    const postPayload = { content: headerContent, embeds: [embed] };
    if (pingEveryone) {
      postPayload.allowedMentions = { parse: ['everyone'] };
    }

    const sent = await channel.send(postPayload);
    data.channelId = targetChannelId;
    data.messageId = sent.id;
    saveGuildLeaderboardData(guildId, data);
  } catch (err) {
    logger.debug(`[Leaderboard] Live update notice: ${err.message}`);
  }
}

/**
 * Initializes live leaderboard automatically on startup when LEADERBOARD_CHANNEL_ID is configured in .env.
 */
export async function initLeaderboardFromEnv(client) {
  const envChannelId = (process.env.LEADERBOARD_CHANNEL_ID || '').trim();
  if (!envChannelId || !client?.guilds) return;

  try {
    const channel = await client.channels.fetch(envChannelId).catch(() => null);
    if (!channel || !channel.guildId || !channel.isTextBased()) return;

    const data = getGuildLeaderboardData(channel.guildId);
    if (!data.channelId) {
      data.channelId = envChannelId;
      saveGuildLeaderboardData(channel.guildId, data);
    }

    await updateLiveLeaderboard(channel.guildId, client);
    logger.info(`[Leaderboard] Automatic leaderboard alert active in #${channel.name} (${envChannelId}).`);
  } catch (err) {
    logger.debug(`[Leaderboard] Env init notice: ${err.message}`);
  }
}

/**
 * Awards +1 point for a valid shared reel/media (60s per-user URL cooldown) and updates live leaderboard.
 */
export async function awardReelSharePoints(userId, guildId, channel, client, rawUrl = '') {
  if (!userId || !guildId) return null;

  if (rawUrl) {
    let cleanUrl = rawUrl.replace(/\?.*$/, '');
    if (!cleanUrl.endsWith('/')) cleanUrl += '/';
    const key = `${userId}:${cleanUrl}`;
    const last = recentAwardedReels.get(key);
    const now = Date.now();
    if (last && now - last < 60_000) {
      return null;
    }
    recentAwardedReels.set(key, now);
    if (recentAwardedReels.size > 500) {
      const oldest = recentAwardedReels.keys().next().value;
      recentAwardedReels.delete(oldest);
    }
  }

  const data = getGuildLeaderboardData(guildId);
  const existingSum = Object.values(data.users || {}).reduce((acc, u) => acc + Number(u?.points || 0), 0);
  const prevTotalReels = Number.isFinite(data.totalReels) ? Number(data.totalReels) : existingSum;
  const totalReels = prevTotalReels + 1;

  const prevPoints = Number(data.users[userId]?.points || 0);
  const newPoints = prevPoints + 1;
  const prevRank = getRankForPoints(prevPoints);
  const newRank = getRankForPoints(newPoints);

  data.users[userId] = {
    points: newPoints,
    lastUpdated: Date.now()
  };
  data.totalReels = totalReels;
  saveGuildLeaderboardData(guildId, data);

  const alertChannelId = data.channelId || (process.env.LEADERBOARD_CHANNEL_ID || '').trim() || null;
  let alertChannel = channel;
  if (alertChannelId && client) {
    const fetched = await client.channels.fetch(alertChannelId).catch(() => null);
    if (fetched && fetched.isTextBased()) alertChannel = fetched;
  }

  const isTenReelMilestone = totalReels > 0 && totalReels % 10 === 0;
  const leveledUp = newRank !== prevRank;

  if (isTenReelMilestone && alertChannel && alertChannel.isTextBased()) {
    const pingEveryone = String(process.env.LEADERBOARD_PING_EVERYONE ?? 'false').toLowerCase() === 'true';
    const milestoneLines = [
      `${pingEveryone ? '@everyone ' : ''}🎉 **Congratulations!** **${totalReels} reels** completed in this server! Shoutout to <@${userId}> for sharing reel #${totalReels}! 🎞️🏆`
    ];
    if (leveledUp) {
      milestoneLines.push(`✨ <@${userId}> also leveled up to **${newRank}** (**${newPoints} points**)!`);
    }

    const alertPayload = {
      content: milestoneLines.join('\n'),
      embeds: [buildLeaderboardEmbed(guildId)]
    };
    if (pingEveryone) {
      alertPayload.allowedMentions = { parse: ['everyone'] };
    }

    const sentAlert = await alertChannel.send(alertPayload).catch(() => null);
    if (sentAlert) {
      data.channelId = alertChannel.id;
      data.messageId = sentAlert.id;
      saveGuildLeaderboardData(guildId, data);
    }
    return { points: newPoints, rank: newRank, leveledUp, totalReels, milestoneAlert: true };
  }

  if (leveledUp && alertChannel && alertChannel.isTextBased()) {
    await alertChannel
      .send(`🎉 Congratulations <@${userId}>! You leveled up to **${newRank}**! (**${newPoints} points**)`)
      .catch(() => {});
  }

  await updateLiveLeaderboard(guildId, client);

  return { points: newPoints, rank: newRank, leveledUp, totalReels, milestoneAlert: false };
}
