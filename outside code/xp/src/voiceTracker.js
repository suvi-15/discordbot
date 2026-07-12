import { config } from "../config.js";
import { addXp } from "./xp.js";
import { applyLevelRoles } from "./roles.js";
import { getSettings } from "./db.js";

// Mapa: `${guildId}:${userId}` -> timestamp wejścia na vc
const joinTimes = new Map();

function key(g, u) { return `${g}:${u}`; }

function shouldIgnore(member, channel) {
  if (!channel) return true;
  if (member.user.bot) return true;
  if (channel.type === 13 /* StageVoice */ || channel.type === 2 /* GuildVoice */) {
    // ok
  } else return true;
  if (config.ignoredChannels.includes(channel.id)) return true;
  if (member.roles.cache.some((r) => config.ignoredRoles.includes(r.id))) return true;
  // AFK channel?
  if (channel.guild.afkChannelId && channel.id === channel.guild.afkChannelId) return true;
  // sam na kanale?
  const humans = channel.members.filter((m) => !m.user.bot);
  if (humans.size < 2) return true;
  return false;
}

export function handleVoiceUpdate(oldState, newState) {
  const member = newState.member || oldState.member;
  if (!member) return;
  const k = key(member.guild.id, member.id);

  const leftChannel = oldState.channelId && oldState.channelId !== newState.channelId;
  const joinedChannel = newState.channelId && oldState.channelId !== newState.channelId;

  if (leftChannel) {
    const since = joinTimes.get(k);
    if (since) {
      const minutes = (Date.now() - since) / 60000;
      if (minutes >= 1) {
        const xp = Math.floor(minutes * config.xpPerVoiceMinute);
        if (xp > 0) {
          const res = addXp(member.guild.id, member.id, xp);
          if (res.leveledUp) {
            applyLevelRoles(member, res.newLevel).catch(() => {});
            announceLevelUp(member, res.newLevel);
          }
        }
      }
      joinTimes.delete(k);
    }
  }

  if (joinedChannel) {
    if (!shouldIgnore(member, newState.channel)) {
      joinTimes.set(k, Date.now());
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
