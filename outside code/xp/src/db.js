import Database from "better-sqlite3";
import { fileURLToPath } from "url";
import path from "path";
import fs from "fs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(__dirname, "..", "data");
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

const db = new Database(path.join(dataDir, "xp.sqlite"));
db.pragma("journal_mode = WAL");

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    guild_id TEXT NOT NULL,
    user_id  TEXT NOT NULL,
    xp       INTEGER NOT NULL DEFAULT 0,
    level    INTEGER NOT NULL DEFAULT 0,
    last_message_ts INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (guild_id, user_id)
  );

  CREATE TABLE IF NOT EXISTS settings (
    guild_id TEXT PRIMARY KEY,
    level_up_channel TEXT,
    announce_level_up INTEGER NOT NULL DEFAULT 1
  );
`);

// --- helpers ---
const getUserStmt = db.prepare(
  "SELECT * FROM users WHERE guild_id = ? AND user_id = ?"
);
const upsertUserStmt = db.prepare(`
  INSERT INTO users (guild_id, user_id, xp, level, last_message_ts)
  VALUES (?, ?, ?, ?, ?)
  ON CONFLICT(guild_id, user_id) DO UPDATE SET
    xp = excluded.xp,
    level = excluded.level,
    last_message_ts = excluded.last_message_ts
`);

export function getUser(guildId, userId) {
  return (
    getUserStmt.get(guildId, userId) || {
      guild_id: guildId,
      user_id: userId,
      xp: 0,
      level: 0,
      last_message_ts: 0,
    }
  );
}

export function saveUser(u) {
  upsertUserStmt.run(u.guild_id, u.user_id, u.xp, u.level, u.last_message_ts);
}

export function setUserXp(guildId, userId, xp, level) {
  const u = getUser(guildId, userId);
  u.xp = xp;
  u.level = level;
  saveUser(u);
}

export function getLeaderboard(guildId, limit = 10) {
  return db
    .prepare(
      "SELECT user_id, xp, level FROM users WHERE guild_id = ? ORDER BY xp DESC LIMIT ?"
    )
    .all(guildId, limit);
}

export function getRank(guildId, userId) {
  const row = db
    .prepare(
      `SELECT COUNT(*) + 1 AS rank FROM users
       WHERE guild_id = ? AND xp > (SELECT xp FROM users WHERE guild_id = ? AND user_id = ?)`
    )
    .get(guildId, guildId, userId);
  return row ? row.rank : null;
}

export function getSettings(guildId) {
  return (
    db.prepare("SELECT * FROM settings WHERE guild_id = ?").get(guildId) || {
      guild_id: guildId,
      level_up_channel: null,
      announce_level_up: 1,
    }
  );
}

export function updateSettings(guildId, patch) {
  const cur = getSettings(guildId);
  const next = { ...cur, ...patch };
  db.prepare(
    `INSERT INTO settings (guild_id, level_up_channel, announce_level_up)
     VALUES (?, ?, ?)
     ON CONFLICT(guild_id) DO UPDATE SET
       level_up_channel = excluded.level_up_channel,
       announce_level_up = excluded.announce_level_up`
  ).run(guildId, next.level_up_channel, next.announce_level_up);
}

export default db;
