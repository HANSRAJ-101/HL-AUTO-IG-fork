import fs from 'fs';
import path from 'path';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const CONFIG_FILE = path.join(DATA_DIR, 'guilds.json');

function ensureStore() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(CONFIG_FILE)) {
    fs.writeFileSync(CONFIG_FILE, '{}', 'utf8');
  }
}

function readAll() {
  ensureStore();
  try {
    const raw = fs.readFileSync(CONFIG_FILE, 'utf8');
    return JSON.parse(raw || '{}');
  } catch {
    return {};
  }
}

function writeAll(data) {
  ensureStore();
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(data, null, 2), 'utf8');
}

export function getGuildConfig(targetId) {
  const all = readAll();
  return {
    guildId: targetId,
    targetType: String(targetId).startsWith('dm_') ? 'dm' : 'guild',
    dmUserId: String(targetId).startsWith('dm_') ? String(targetId).slice(3) : null,
    autoReelEnabled: false,
    autoReelLink: null,
    autoReelChannelId: null,
    autoReelPostedIds: [],
    autoReelLastChecked: null,
    autoReelUpdatedAt: null,
    ...(all[targetId] || {})
  };
}

export function saveGuildConfig(targetId, config) {
  const all = readAll();
  all[targetId] = {
    ...config,
    guildId: targetId,
    autoReelUpdatedAt: Date.now()
  };
  writeAll(all);
  return all[targetId];
}

export function getAllGuildConfigs() {
  return readAll();
}
