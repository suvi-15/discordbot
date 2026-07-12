const fs = require("node:fs");
const path = require("node:path");
const initSqlJs = require("sql.js");

let dbPromise;

function ensureDataDir() {
  const dataDir = path.join(process.cwd(), "data");
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  return dataDir;
}

function getDbPath() {
  return path.join(ensureDataDir(), "reminders.sqlite");
}

async function getDb() {
  if (!dbPromise) {
    dbPromise = (async () => {
      const SQL = await initSqlJs({
        locateFile: (file) =>
          path.join(process.cwd(), "node_modules", "sql.js", "dist", file),
      });

      const dbPath = getDbPath();
      const exists = fs.existsSync(dbPath);
      const db = exists
        ? new SQL.Database(fs.readFileSync(dbPath))
        : new SQL.Database();

      db.run(
        `
        CREATE TABLE IF NOT EXISTS reminders (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id TEXT NOT NULL,
          channel_id TEXT NOT NULL,
          guild_id TEXT,
          message TEXT,
          remind_at INTEGER NOT NULL,
          created_at INTEGER NOT NULL,
          sent_at INTEGER
        )
        `
      );

      return db;
    })();
  }

  return dbPromise;
}

async function persistDb(db) {
  const data = db.export();
  fs.writeFileSync(getDbPath(), Buffer.from(data));
}

function parseDuration(input) {
  if (!input) return null;
  const trimmed = input.trim().toLowerCase();

  const matches = [...trimmed.matchAll(/(\d+)([smhd])/g)];
  if (matches.length === 0) return null;

  let totalMs = 0;
  for (const match of matches) {
    const value = Number(match[1]);
    const unit = match[2];
    if (!Number.isFinite(value) || value <= 0) return null;

    if (unit === "s") totalMs += value * 1000;
    if (unit === "m") totalMs += value * 60 * 1000;
    if (unit === "h") totalMs += value * 60 * 60 * 1000;
    if (unit === "d") totalMs += value * 24 * 60 * 60 * 1000;
  }

  return totalMs > 0 ? totalMs : null;
}

function formatDuration(ms) {
  const totalSeconds = Math.floor(ms / 1000);
  const seconds = totalSeconds % 60;
  const minutes = Math.floor(totalSeconds / 60) % 60;
  const hours = Math.floor(totalSeconds / 3600) % 24;
  const days = Math.floor(totalSeconds / 86400);

  const parts = [];
  if (days) parts.push(`${days}d`);
  if (hours) parts.push(`${hours}h`);
  if (minutes) parts.push(`${minutes}m`);
  if (seconds || parts.length === 0) parts.push(`${seconds}s`);

  return parts.join(" ");
}

async function addReminder({ userId, channelId, guildId, message, remindAt }) {
  const database = await getDb();
  const createdAt = Date.now();

  const stmt = database.prepare(
    `
    INSERT INTO reminders (user_id, channel_id, guild_id, message, remind_at, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
    `
  );

  stmt.run([
    userId,
    channelId,
    guildId || null,
    message || null,
    remindAt,
    createdAt,
  ]);
  stmt.free();

  await persistDb(database);
  const result = database.exec("SELECT last_insert_rowid() AS id");
  return result?.[0]?.values?.[0]?.[0] ?? null;
}

function queryRows(database, sql, params = []) {
  const stmt = database.prepare(sql);
  stmt.bind(params);
  const rows = [];
  while (stmt.step()) {
    rows.push(stmt.getAsObject());
  }
  stmt.free();
  return rows;
}

async function getDueReminders(limit = 25) {
  const database = await getDb();
  const now = Date.now();

  return queryRows(
    database,
    `
    SELECT * FROM reminders
    WHERE sent_at IS NULL AND remind_at <= ?
    ORDER BY remind_at ASC
    LIMIT ?
    `,
    [now, limit]
  );
}

async function getUserReminders(userId, limit = 5) {
  const database = await getDb();

  return queryRows(
    database,
    `
    SELECT * FROM reminders
    WHERE sent_at IS NULL AND user_id = ?
    ORDER BY remind_at ASC
    LIMIT ?
    `,
    [userId, limit]
  );
}

async function cancelReminder(id, userId) {
  const database = await getDb();
  const now = Date.now();

  const rows = queryRows(
    database,
    `
    SELECT * FROM reminders
    WHERE id = ? AND user_id = ? AND sent_at IS NULL
    LIMIT 1
    `,
    [id, userId]
  );

  const reminder = rows[0];
  if (!reminder) return null;

  const stmt = database.prepare(
    `
    UPDATE reminders
    SET sent_at = ?
    WHERE id = ?
    `
  );
  stmt.run([now, id]);
  stmt.free();

  await persistDb(database);
  return reminder;
}

async function markReminderSent(ids) {
  if (!ids?.length) return;
  const database = await getDb();
  const now = Date.now();

  const stmt = database.prepare(
    `
    UPDATE reminders
    SET sent_at = ?
    WHERE id = ?
    `
  );

  database.run("BEGIN");
  try {
    for (const id of ids) {
      stmt.run([now, id]);
    }
    database.run("COMMIT");
  } catch (error) {
    database.run("ROLLBACK");
    throw error;
  } finally {
    stmt.free();
  }

  await persistDb(database);
}

module.exports = {
  getDb,
  parseDuration,
  formatDuration,
  addReminder,
  getDueReminders,
  getUserReminders,
  cancelReminder,
  markReminderSent,
};
