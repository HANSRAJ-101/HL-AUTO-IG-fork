import 'dotenv/config';
import { REST, Routes } from 'discord.js';
import * as downloadCmd from './commands/download.js';
import * as autoreelCmd from './commands/autoreel.js';
import * as leaderboardCmd from './commands/leaderboard.js';
import * as helpCmd from './commands/help.js';
import { logger } from './utils/logger.js';

export const commandModules = [downloadCmd, autoreelCmd, leaderboardCmd, helpCmd];

export async function registerCommands() {
  const token = process.env.DISCORD_TOKEN;
  const clientId = process.env.CLIENT_ID;
  const guildId = process.env.GUILD_ID;

  if (!token || !clientId) {
    throw new Error('Missing DISCORD_TOKEN or CLIENT_ID in .env');
  }

  const body = commandModules.map((cmd) => cmd.data.toJSON());
  const rest = new REST({ version: '10' }).setToken(token);

  // Always register globally so User Install & Bot DMs work everywhere
  await rest.put(Routes.applicationCommands(clientId), { body });
  logger.info(`[Commands] Registered ${body.length} global slash command(s).`);

  if (guildId) {
    await rest.put(Routes.applicationGuildCommands(clientId, guildId), { body });
    logger.info(`[Commands] Synced ${body.length} guild slash command(s) to ${guildId}.`);
  }
}

// Allow running standalone via `npm run deploy`
if (process.argv[1] && process.argv[1].endsWith('deploy-commands.js')) {
  registerCommands().catch((err) => {
    logger.error(`[Commands] Deployment failed: ${err.message}`);
    process.exitCode = 1;
  });
}
