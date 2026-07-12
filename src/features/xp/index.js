const { Events } = require("discord.js");
const { config } = require("./config");
const { getUser, saveUser, getSettings } = require("./db");
const { addXp } = require("./xp");
const { applyLevelRoles } = require("./roles");
const { handleVoiceUpdate } = require("./voiceTracker");

function setupXp(client) {
  // --- XP za wiadomości ---
  client.on(Events.MessageCreate, async (message) => {
    if (!message.inGuild() || message.author.bot) return;
    if (config.ignoredChannels.includes(message.channelId)) return;
    if (message.member?.roles.cache.some((r) => config.ignoredRoles.includes(r.id))) return;

    const u = getUser(message.guild.id, message.author.id);
    const now = Date.now();
    if (now - u.last_message_ts < config.messageCooldownSeconds * 1000) return;

    u.last_message_ts = now;
    saveUser(u);

    const res = addXp(message.guild.id, message.author.id, config.xpPerMessage);
    if (res.leveledUp && message.member) {
      await applyLevelRoles(message.member, res.newLevel).catch(() => {});
      announceLevelUp(message, res.newLevel);
    }
  });

  // --- XP za vc ---
  client.on(Events.VoiceStateUpdate, (oldS, newS) => {
    handleVoiceUpdate(oldS, newS);
  });
}

function announceLevelUp(message, level) {
  const settings = getSettings(message.guild.id);
  if (!settings.announce_level_up) return;
  const target = settings.level_up_channel
    ? message.guild.channels.cache.get(settings.level_up_channel)
    : message.channel;
  if (target?.isTextBased()) {
    target.send(`🎉 ${message.author} awansował na **poziom ${level}**!`).catch(() => {});
  }
}

module.exports = {
  setupXp,
};
