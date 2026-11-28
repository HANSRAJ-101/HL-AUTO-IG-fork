import {
  SlashCommandBuilder,
  EmbedBuilder,
  ChannelType,
  PermissionFlagsBits,
  ApplicationIntegrationType,
  InteractionContextType
} from 'discord.js';
import { getGuildConfig, saveGuildConfig } from '../utils/configStore.js';
import {
  checkAndRelayGuild,
  parseInstagramLink
} from '../services/autoReelService.js';
import { BOT_LOGO_URL, BOT_BANNER_URL, COPYRIGHT_FOOTER } from '../utils/branding.js';

export const data = new SlashCommandBuilder()
  .setName('autoreel')
  .setDescription('Configure and control automatic Instagram reel downloads & posting 🎬')
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  .setIntegrationTypes(ApplicationIntegrationType.GuildInstall, ApplicationIntegrationType.UserInstall)
  .setContexts(InteractionContextType.Guild, InteractionContextType.BotDM, InteractionContextType.PrivateChannel)
  .addSubcommand((sub) =>
    sub
      .setName('setup')
      .setDescription('Set the Instagram profile or reel URL (and optional server channel) to monitor')
      .addStringOption((opt) =>
        opt
          .setName('link')
          .setDescription('Instagram profile URL (e.g. https://www.instagram.com/username/) or reel URL')
          .setRequired(true)
      )
      .addChannelOption((opt) =>
        opt
          .setName('channel')
          .setDescription('Server channel for posts (defaults to current channel; ignored in DM)')
          .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
          .setRequired(false)
      )
  )
  .addSubcommand((sub) =>
    sub
      .setName('check')
      .setDescription('Manually scan for new reels and post them right now')
  )
  .addSubcommand((sub) =>
    sub
      .setName('status')
      .setDescription('Show current Auto Reel configuration and status')
  )
  .addSubcommand((sub) =>
    sub
      .setName('stop')
      .setDescription('Pause / disable automatic reel posting')
  );

export const execute = async (interaction) => {
  const isDM = !interaction.guildId;
  const targetId = isDM ? `dm_${interaction.user.id}` : interaction.guildId;
  const sub = interaction.options.getSubcommand();

  if (sub === 'setup') {
    await interaction.deferReply({ ephemeral: true });
    const link = interaction.options.getString('link', true).trim();
    const chosenChannel = interaction.options.getChannel('channel');
    const parsed = parseInstagramLink(link);

    const config = getGuildConfig(targetId);
    config.targetType = isDM ? 'dm' : 'guild';
    config.dmUserId = isDM ? interaction.user.id : null;
    config.setupByUserId = interaction.user.id;
    config.autoReelEnabled = true;
    config.autoReelLink = parsed.cleanUrl || link;

    if (isDM) {
      config.autoReelChannelId = interaction.channelId || null;
    } else {
      const targetChannelId = chosenChannel?.id || interaction.channelId;
      if (!targetChannelId) {
        return interaction.editReply({ content: '⚠️ Could not determine a target channel in this server.' });
      }
      config.autoReelChannelId = targetChannelId;
    }

    saveGuildConfig(targetId, config);

    const scanResult = await checkAndRelayGuild(targetId, interaction.client, true, config);
    const destinationLabel = isDM
      ? `Direct Message (<@${interaction.user.id}>)`
      : `<#${config.autoReelChannelId}>`;

    const embed = new EmbedBuilder()
      .setColor(0xE1306C)
      .setTitle('✅ Auto Reel Post Enabled')
      .setThumbnail(BOT_LOGO_URL)
      .setImage(BOT_BANNER_URL)
      .addFields(
        { name: '📢 Destination', value: destinationLabel, inline: true },
        { name: '🔗 Source', value: config.autoReelLink, inline: false },
        { name: '📡 Initial Scan', value: scanResult.message, inline: false }
      )
      .setFooter({ text: COPYRIGHT_FOOTER })
      .setTimestamp();

    return interaction.editReply({ embeds: [embed] });
  }

  if (sub === 'check') {
    await interaction.deferReply({ ephemeral: true });
    const result = await checkAndRelayGuild(targetId, interaction.client, true);
    return interaction.editReply({
      content: result.success ? `✅ ${result.message}` : `⚠️ ${result.message}`
    });
  }

  if (sub === 'status') {
    const config = getGuildConfig(targetId);
    const destinationLabel =
      config.targetType === 'dm'
        ? `Direct Message (<@${config.dmUserId || interaction.user.id}>)`
        : config.autoReelChannelId
          ? `<#${config.autoReelChannelId}>`
          : 'Not set';

    const embed = new EmbedBuilder()
      .setColor(config.autoReelEnabled ? 0x00C853 : 0xFF5252)
      .setTitle('📊 Auto Reel Monitor Status')
      .setThumbnail(BOT_LOGO_URL)
      .setImage(BOT_BANNER_URL)
      .addFields(
        { name: 'Status', value: config.autoReelEnabled ? '🟢 Active' : '🔴 Disabled', inline: true },
        { name: 'Destination', value: destinationLabel, inline: true },
        { name: 'Posted Count', value: `${config.autoReelPostedIds?.length || 0} tracked`, inline: true },
        { name: 'Source Link', value: config.autoReelLink || 'Not set', inline: false },
        {
          name: 'Last Checked',
          value: config.autoReelLastChecked ? `<t:${Math.floor(config.autoReelLastChecked / 1000)}:R>` : 'Never',
          inline: true
        }
      )
      .setFooter({ text: COPYRIGHT_FOOTER })
      .setTimestamp();

    return interaction.reply({ embeds: [embed], ephemeral: true });
  }

  if (sub === 'stop') {
    const config = getGuildConfig(targetId);
    config.autoReelEnabled = false;
    saveGuildConfig(targetId, config);
    return interaction.reply({
      content: isDM
        ? '🛑 Auto Reel Post has been paused for your DMs.'
        : '🛑 Auto Reel Post has been paused for this server.',
      ephemeral: true
    });
  }
};
