const { config } = require("./config");
const { addXp } = require("./xp");
const { applyLevelRoles } = require("./roles");
const { getSettings } = require("./db");

// Mapa: `${guildId}:${userId}` -> timestamp wejścia na vc (lub momentu kiedy warunki zostały spełnione)
const joinTimes = new Map();

function key(g, u) { return `${g}:${u}`; }

function isValidVoiceChannel(channel) {
  if (!channel) {
    console.log("[VC Debug] isValidVoiceChannel: channel is null/undefined");
    return false;
  }
  // Typy w Discord.js v14: 2 = GuildVoice, 13 = StageVoice
  console.log(`[VC Debug] Checking channel type: ${channel.type} for channel ${channel.name} (${channel.id})`);
  if (channel.type !== 2 && channel.type !== 13) {
    console.log("[VC Debug] isValidVoiceChannel: Channel type is not Voice or Stage");
    return false;
  }
  if (config.ignoredChannels.includes(channel.id)) {
    console.log("[VC Debug] isValidVoiceChannel: Channel is in ignoredChannels list");
    return false;
  }
  // AFK channel
  if (channel.guild.afkChannelId && channel.id === channel.guild.afkChannelId) {
    console.log("[VC Debug] isValidVoiceChannel: Channel is AFK channel");
    return false;
  }
  return true;
}

function isEligible(member) {
  if (member.user.bot) {
    console.log(`[VC Debug] isEligible: ${member.user.tag} is a bot`);
    return false;
  }
  if (member.roles.cache.some((r) => config.ignoredRoles.includes(r.id))) {
    console.log(`[VC Debug] isEligible: ${member.user.tag} has an ignored role`);
    return false;
  }
  return true;
}

function processUserXpAndStopTracking(member, guildId) {
  const k = key(guildId, member.id);
  const since = joinTimes.get(k);
  console.log(`[VC Debug] processUserXpAndStopTracking for ${member.user.tag}. since: ${since}`);
  if (since) {
    const elapsedSeconds = (Date.now() - since) / 1000;
    // Naliczamy XP proporcjonalnie do sekund (xpPerVoiceMinute / 60 za sekundę)
    const xp = Math.floor(elapsedSeconds * (config.xpPerVoiceMinute / 60));
    console.log(`[VC Debug] elapsedSeconds: ${elapsedSeconds}, computed xp: ${xp}`);
    
    if (xp > 0) {
      const res = addXp(guildId, member.id, xp);
      console.log(`[VC Debug] Added ${xp} XP to ${member.user.tag}. Leveled up: ${res.leveledUp}, new level: ${res.newLevel}`);
      if (res.leveledUp) {
        applyLevelRoles(member, res.newLevel).catch(err => {
          console.log(`[VC Debug] Error applying level roles: ${err.message}`);
        });
        announceLevelUp(member, res.newLevel);
      }
    }
    joinTimes.delete(k);
  }
}

function checkAndHandleRemainingUsers(channel) {
  if (!isValidVoiceChannel(channel)) return;
  const humans = channel.members.filter(m => isEligible(m));
  console.log(`[VC Debug] checkAndHandleRemainingUsers in ${channel.name}. Eligible humans remaining: ${humans.size}`);
  if (humans.size < 2) {
    // Jeśli został tylko 1 człowiek lub nikt, przestań go śledzić i przyznaj dotychczasowy XP
    humans.forEach(h => {
      console.log(`[VC Debug] Stopping tracking for remaining human ${h.user.tag}`);
      processUserXpAndStopTracking(h, channel.guild.id);
    });
  }
}

async function handleVoiceUpdate(oldState, newState) {
  const member = newState.member || oldState.member;
  if (!member) {
    console.log("[VC Debug] handleVoiceUpdate: member is null/undefined");
    return;
  }
  
  console.log(`[VC Debug] handleVoiceUpdate triggered for ${member.user.tag}`);
  
  if (!isEligible(member)) {
    console.log(`[VC Debug] Member ${member.user.tag} is not eligible`);
    return;
  }

  const oldChannelId = oldState.channelId;
  const newChannelId = newState.channelId;

  console.log(`[VC Debug] oldChannelId: ${oldChannelId}, newChannelId: ${newChannelId}`);

  const leftChannel = oldChannelId && oldChannelId !== newChannelId;
  const joinedChannel = newChannelId && oldChannelId !== newChannelId;

  const guild = newState.guild || oldState.guild;

  if (leftChannel) {
    console.log(`[VC Debug] ${member.user.tag} left channel ${oldChannelId}`);
    // Użytkownik wyszedł/zmienił kanał - rozlicz go i usuń z joinTimes
    processUserXpAndStopTracking(member, guild.id);
    
    // Sprawdź stary kanał, czy nie został tam tylko 1 człowiek
    let oldChannel = guild.channels.cache.get(oldChannelId);
    if (!oldChannel) {
      console.log(`[VC Debug] Old channel ${oldChannelId} not in cache, fetching...`);
      oldChannel = await guild.channels.fetch(oldChannelId).catch(() => null);
    }
    if (oldChannel) {
      checkAndHandleRemainingUsers(oldChannel);
    } else {
      console.log(`[VC Debug] Could not resolve old channel ${oldChannelId}`);
    }
  }

  if (joinedChannel) {
    console.log(`[VC Debug] ${member.user.tag} joined channel ${newChannelId}`);
    let newChannel = guild.channels.cache.get(newChannelId);
    if (!newChannel) {
      console.log(`[VC Debug] New channel ${newChannelId} not in cache, fetching...`);
      newChannel = await guild.channels.fetch(newChannelId).catch(() => null);
    }
    if (newChannel) {
      console.log(`[VC Debug] New channel resolved: ${newChannel.name}`);
      if (isValidVoiceChannel(newChannel)) {
        const humans = newChannel.members.filter(m => isEligible(m));
        console.log(`[VC Debug] Eligible humans in new channel: ${humans.size}`);
        // Jeśli na kanale jest co najmniej 2 ludzi, zacznij śledzić wszystkich, którzy jeszcze nie są śledzeni
        if (humans.size >= 2) {
          const now = Date.now();
          humans.forEach(h => {
            const k = key(h.guild.id, h.id);
            if (!joinTimes.has(k)) {
              console.log(`[VC Debug] Starting tracking for ${h.user.tag}`);
              joinTimes.set(k, now);
            } else {
              console.log(`[VC Debug] ${h.user.tag} is already tracked`);
            }
          });
        } else {
          console.log("[VC Debug] Not enough humans to start tracking");
        }
      }
    } else {
      console.log(`[VC Debug] Could not resolve new channel ${newChannelId}`);
    }
  }
}

async function announceLevelUp(member, level) {
  const settings = getSettings(member.guild.id);
  if (!settings.announce_level_up) return;
  const channelId = settings.level_up_channel;
  if (!channelId) return;
  const ch = member.guild.channels.cache.get(channelId);
  if (!ch?.isTextBased()) return;
  ch.send(`🎉 ${member} awansował na **poziom ${level}**!`).catch(() => {});
}

module.exports = {
  handleVoiceUpdate,
};
