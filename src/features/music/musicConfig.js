/**
 * Music bot configuration - reads settings from .env
 */
module.exports = {
  // Lavalink node configuration
  nodes: [
    {
      identifier: process.env.LAVALINK_IDENTIFIER || "Main Node",
      host: process.env.LAVALINK_HOST || "localhost",
      port: parseInt(process.env.LAVALINK_PORT, 10) || 2333,
      password: process.env.LAVALINK_PASSWORD || "youshallnotpass",
      maxRetryAttempts: 200,
      retryDelayMs: 40000,
      useSSL: process.env.LAVALINK_SECURE === "true",
    },
  ],

  // Player defaults
  defaultVolume: parseInt(process.env.MUSIC_DEFAULT_VOLUME, 10) || 100,
  disconnectTime: parseInt(process.env.MUSIC_DISCONNECT_TIME, 10) || 30000,
  twentyFourSeven: process.env.MUSIC_24_7 === "true",
  autoQueue: process.env.MUSIC_AUTO_QUEUE === "true",
  autoPause: process.env.MUSIC_AUTO_PAUSE !== "false", // default true
  autoLeave: process.env.MUSIC_AUTO_LEAVE === "true",
  serverDeafen: process.env.MUSIC_SERVER_DEAFEN !== "false", // default true

  // Embed
  embedColor: process.env.MUSIC_EMBED_COLOR || "#2f3136",
  iconURL:
    process.env.MUSIC_ICON_URL ||
    "https://cdn.darrennathanael.com/icons/spinning_disk.gif",
};
