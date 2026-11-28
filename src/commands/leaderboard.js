import {
  SlashCommandBuilder,
  EmbedBuilder,
  ChannelType,
  PermissionFlagsBits,
  MessageFlags
} from 'discord.js';
import {
  buildLeaderboardEmbed,
  getGuildLeaderboardData,
  saveGuildLeaderboardData,
  getRankForPoints,
  getNextRankInfo
} from '../services/reelsLeaderboardService.js';
import { BOT_LOGO_URL, COPYRIGHT_FOOTER } from '../utils/branding.js';

const ANNOUNCE_TEXT =
  '@everyone 📢 **You can also participate! Send Instagram reels and post URL for automatic download! 🎞️✨**';

export const data = new SlashCommandBuilder()
  .setName('leaderboard')
  .setDescription('View the Top 10 Reels Sharers Leaderboard and your rank 🏆')
  .addSubcommand((sub) =>
    sub
      .setName('top')
      .setDescription('Show the Top 10 Reels Sharers Leaderboard')
      .addBooleanOption((opt) =>
        opt
          .setName('announce')
          .setDescription('Include @everyone participation announcement (Manage Server only)')
          .setRequired(false)
      )
  )
  .addSubcommand((sub) =>
    sub
      .setName('rank')
      .setDescription('Check your (or another user\'s) reel sharing rank and points')
      .addUserOption((opt) =>
        opt
          .setName('user')
          .setDescription('User to check (defaults to you)')
          .setRequired(false)
      )
  )
  .addSubcommand((sub) =>
    sub
      .setName('setup')
      .setDescription('Post a live auto-updating Top 10 Leaderboard in a channel (Manage Server only)')
      .addChannelOption((opt) =>
        opt
          .setName('channel')
          .setDescription('Channel for the live leaderboard (defaults to current channel)')
          .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
          .setRequired(false)
      )
      .addBooleanOption((opt) =>
        opt
          .setName('announce')
          .setDescription('Include @everyone participation announcement')
          .setRequired(false)
      )
  )
  .addSubcommand((sub) =>
    sub
      .setName('reset')
      .setDescription('Reset all leaderboard points in this server (Manage Server only)')
  );

export const execute = async (interaction) => {
  if (!interaction.guildId) {
    return interaction.reply({
      content: 'Leaderboard rankings are tracked per server. Please run `/leaderboard` inside a server.',
      flags: MessageFlags.Ephemeral
    });
  }

  const sub = interaction.options.getSubcommand();
  const hasManageGuild = interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild);

  if (sub === 'top') {
    const announce = interaction.options.getBoolean('announce') || false;
    const embed = buildLeaderboardEmbed(interaction.guildId);
    const payload = { embeds: [embed] };

    if (announce && hasManageGuild) {
      payload.content = ANNOUNCE_TEXT;
      payload.allowedMentions = { parse: ['everyone'] };
    }

    return interaction.reply(payload);
  }

  if (sub === 'rank') {
    const targetUser = interaction.options.getUser('user') || interaction.user;
    const dataStore = getGuildLeaderboardData(interaction.guildId);
    const points = Number(dataStore.users?.[targetUser.id]?.points || 0);
    const rankLabel = getRankForPoints(points);
    const nextInfo = getNextRankInfo(points);

    const sorted = Object.entries(dataStore.users || {})
      .map(([id, info]) => ({ id, points: Number(info?.points || 0) }))
      .filter((u) => u.points > 0)
      .sort((a, b) => b.points - a.points);
    const posIndex = sorted.findIndex((u) => u.id === targetUser.id);
    const positionText = posIndex >= 0 ? `#${posIndex + 1}` : 'Unranked';

    const embed = new EmbedBuilder()
      .setColor(0xE1306C)
      .setTitle(`🏅 ${targetUser.username}'s Reel Rank`)
      .setThumbnail(targetUser.displayAvatarURL({ size: 256 }) || BOT_LOGO_URL)
      .addFields(
        { name: '📊 Server Rank', value: positionText, inline: true },
        { name: '⭐ Points', value: `${points}`, inline: true },
        { name: '🎖️ Tier', value: `\`${rankLabel}\``, inline: true },
        {
          name: '🚀 Next Level',
          value: nextInfo
            ? `**${nextInfo.needed}** more point(s) to reach \`${nextInfo.nextLabel}\``
            : 'Max rank reached! 👑',
          inline: false
        }
      )
      .setFooter({ text: COPYRIGHT_FOOTER })
      .setTimestamp();

    return interaction.reply({ embeds: [embed] });
  }

  if (sub === 'setup') {
    if (!hasManageGuild) {
      return interaction.reply({
        content: '⚠️ You need the **Manage Server** permission to set up the live leaderboard.',
        flags: MessageFlags.Ephemeral
      });
    }

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const chosenChannel = interaction.options.getChannel('channel') || interaction.channel;
    const announce = interaction.options.getBoolean('announce') ?? true;

    if (!chosenChannel || !chosenChannel.isTextBased()) {
      return interaction.editReply({ content: '⚠️ Please pick a valid text channel.' });
    }

    const embed = buildLeaderboardEmbed(interaction.guildId);
    const postPayload = { embeds: [embed] };
    if (announce) {
      postPayload.content = ANNOUNCE_TEXT;
      postPayload.allowedMentions = { parse: ['everyone'] };
    }

    const sentMsg = await chosenChannel.send(postPayload);
    const store = getGuildLeaderboardData(interaction.guildId);
    store.channelId = chosenChannel.id;
    store.messageId = sentMsg.id;
    saveGuildLeaderboardData(interaction.guildId, store);

    return interaction.editReply({
      content: `✅ Live Top 10 Reels Leaderboard posted in <#${chosenChannel.id}> and will auto-update as users share reels!`
    });
  }

  if (sub === 'reset') {
    if (!hasManageGuild) {
      return interaction.reply({
        content: '⚠️ You need the **Manage Server** permission to reset the leaderboard.',
        flags: MessageFlags.Ephemeral
      });
    }

    const store = getGuildLeaderboardData(interaction.guildId);
    store.users = {};
    store.totalReels = 0;
    saveGuildLeaderboardData(interaction.guildId, store);

    return interaction.reply({
      content: '🗑️ Server Reels Leaderboard points have been reset.',
      flags: MessageFlags.Ephemeral
    });
  }
};
