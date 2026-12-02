import 'dotenv/config';
import {
  Client,
  Collection,
  Events,
  GatewayIntentBits,
  MessageFlags,
  Options,
  Partials
} from 'discord.js';
import { commandModules, registerCommands } from './deploy-commands.js';
import { startAutoReelMonitor, stopAutoReelMonitor } from './services/autoReelService.js';
import { handleAutoLinkMessage } from './services/autoLinkService.js';
import { initLeaderboardFromEnv } from './services/reelsLeaderboardService.js';
import { logger } from './utils/logger.js';

if (!process.env.DISCORD_TOKEN) {
  logger.error('Missing DISCORD_TOKEN in .env file. Copy .env.example to .env and fill in your credentials.');
  process.exit(1);
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.DirectMessages,
    GatewayIntentBits.MessageContent
  ],
  partials: [Partials.Channel],
  makeCache: Options.cacheWithLimits({
    ...Options.DefaultMakeCacheSettings,
    ReactionManager: 0,
    GuildMemberManager: 10,
    MessageManager: 15,
    UserManager: 25,
    ThreadManager: 0,
    ThreadMemberManager: 0,
    PresenceManager: 0,
    VoiceStateManager: 0,
    StageInstanceManager: 0,
    GuildEmojiManager: 0,
    GuildStickerManager: 0,
    GuildScheduledEventManager: 0,
    AutoModerationRuleManager: 0
  }),
  sweepers: {
    ...Options.DefaultSweeperSettings,
    messages: { interval: 300, lifetime: 600 }
  }
});

client.commands = new Collection();
for (const cmd of commandModules) {
  client.commands.set(cmd.data.name, cmd);
}

client.once(Events.ClientReady, async (readyClient) => {
  const rssMb = Math.round(process.memoryUsage().rss / 1024 / 1024);
  logger.info(`Logged in as ${readyClient.user.tag} (${readyClient.user.id}) [RAM: ${rssMb} MB]`);

  if (process.env.CLIENT_ID) {
    try {
      await registerCommands();
    } catch (err) {
      logger.warn(`[Startup] Auto-registering slash commands failed: ${err.message}`);
    }
  } else {
    logger.warn('[Startup] CLIENT_ID not set in .env; skipping automatic slash command registration.');
  }

  // Stagger background tasks slightly to avoid startup RAM spikes on 256MB containers
  setTimeout(() => {
    startAutoReelMonitor(readyClient);
    initLeaderboardFromEnv(readyClient).catch(() => {});
  }, 2500);
});

client.on(Events.MessageCreate, async (message) => {
  try {
    await handleAutoLinkMessage(message);
  } catch (err) {
    logger.error(`[MessageCreate] Auto-link error: ${err.message}`);
  }
});

client.on(Events.InteractionCreate, async (interaction) => {
  if (!interaction.isChatInputCommand()) return;

  const command = client.commands.get(interaction.commandName);
  if (!command) return;

  try {
    await command.execute(interaction);
  } catch (err) {
    logger.error(`[Interaction] Error executing /${interaction.commandName}: ${err.message}`);
    const payload = {
      content: '❌ Something went wrong while running this command.',
      flags: MessageFlags.Ephemeral
    };
    if (interaction.replied || interaction.deferred) {
      await interaction.followUp(payload).catch(() => {});
    } else {
      await interaction.reply(payload).catch(() => {});
    }
  }
});

const shutdown = () => {
  logger.info('Shutting down bot...');
  stopAutoReelMonitor();
  client.destroy();
  process.exit(0);
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

process.on('unhandledRejection', (err) => {
  logger.error(`[Process] Unhandled rejection: ${err?.stack || err?.message || err}`);
});

process.on('uncaughtException', (err) => {
  logger.error(`[Process] Uncaught exception: ${err?.stack || err?.message || err}`);
});

client.on(Events.Error, (err) => {
  logger.error(`[Discord] Client error: ${err?.message || err}`);
});

client.login(process.env.DISCORD_TOKEN).catch((err) => {
  if (/disallowed intents/i.test(err.message)) {
    logger.error(
      'Disallowed Intents! Enable "Message Content Intent" in Discord Developer Portal -> Bot -> Privileged Gateway Intents.'
    );
  } else {
    logger.error(`Failed to login to Discord: ${err.message}`);
  }
  process.exit(1);
});
