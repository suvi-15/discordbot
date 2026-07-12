const fs = require("node:fs");
const path = require("node:path");
const {
  ChannelType,
  PermissionFlagsBits,
} = require("discord.js");
const { logError } = require("../../utils/logger");

const configPath = path.join(process.cwd(), "data", "temp-vc.json");
const statePath = path.join(process.cwd(), "data", "temp-vc-state.json");

const ownerToChannel = new Map();
const channelToOwner = new Map();

function loadConfig() {
  try {
    const raw = fs.readFileSync(configPath, "utf8");
    return JSON.parse(raw);
  } catch (error) {
    return {
      enabled: false,
      triggerChannelId: null,
      categoryId: null,
      nameTemplate: "{user} • VC",
      userLimit: 0,
    };
  }
}

function loadState() {
  try {
    const raw = fs.readFileSync(statePath, "utf8");
    return JSON.parse(raw);
  } catch (error) {
    return { owners: {} };
  }
}

function saveState(state) {
  fs.mkdirSync(path.dirname(statePath), { recursive: true });
  fs.writeFileSync(statePath, JSON.stringify(state, null, 2));
}

function getOwnerSettings(ownerId) {
  const state = loadState();
  return state.owners?.[ownerId] || null;
}

function setOwnerSettings(ownerId, settings) {
  const state = loadState();
  state.owners = state.owners || {};
  state.owners[ownerId] = settings;
  saveState(state);
}

function formatName(template, member) {
  const name = template || "{user} • VC";
  const displayName = member?.displayName || member?.user?.username || "User";
  return name.replace("{user}", displayName);
}

function isLocked(channel) {
  const overwrite = channel.permissionOverwrites.cache.get(
    channel.guild.roles.everyone.id
  );
  return overwrite?.deny?.has(PermissionFlagsBits.Connect) || false;
}

function getChannelSettings(channel) {
  const overwrites = channel.permissionOverwrites.cache.map((overwrite) => ({
    id: overwrite.id,
    type: overwrite.type,
    allow: (overwrite.allow?.bitfield ?? 0n).toString(),
    deny: (overwrite.deny?.bitfield ?? 0n).toString(),
  }));

  return {
    name: channel.name,
    userLimit: channel.userLimit || 0,
    bitrate: channel.bitrate || null,
    rtcRegion: channel.rtcRegion || null,
    locked: isLocked(channel),
    overwrites,
  };
}

function normalizeOwnerOverwrite(ownerId, base) {
  const allow = BigInt(base?.allow ?? 0);
  const deny = BigInt(base?.deny ?? 0);
  const required =
    PermissionFlagsBits.ViewChannel |
    PermissionFlagsBits.Connect |
    PermissionFlagsBits.Speak |
    PermissionFlagsBits.Stream |
    PermissionFlagsBits.PrioritySpeaker |
    PermissionFlagsBits.MoveMembers |
    PermissionFlagsBits.MuteMembers |
    PermissionFlagsBits.DeafenMembers |
    PermissionFlagsBits.ManageChannels |
    PermissionFlagsBits.ManageRoles;

  return {
    id: ownerId,
    type: 1,
    allow: (allow | BigInt(required)).toString(),
    deny: deny.toString(),
  };
}

function buildPermissionOverwrites(guild, ownerId, saved, locked) {
  if (saved?.overwrites?.length) {
    const withOwner = saved.overwrites.filter(
      (overwrite) => overwrite.id !== ownerId
    );
    const ownerOverwrite = saved.overwrites.find(
      (overwrite) => overwrite.id === ownerId
    );

    withOwner.push(normalizeOwnerOverwrite(ownerId, ownerOverwrite));
    return withOwner.map((overwrite) => ({
      id: overwrite.id,
      type: overwrite.type,
      allow: overwrite.allow?.toString?.() ?? overwrite.allow,
      deny: overwrite.deny?.toString?.() ?? overwrite.deny,
    }));
  }

  const everyoneOverwrite = {
    id: guild.roles.everyone.id,
    allow: [
      PermissionFlagsBits.ViewChannel,
      PermissionFlagsBits.Speak,
    ],
    deny: locked ? [PermissionFlagsBits.Connect] : [],
  };
  if (!locked) {
    everyoneOverwrite.allow.push(PermissionFlagsBits.Connect);
  }

  return [
    everyoneOverwrite,
    {
      id: ownerId,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.Connect,
        PermissionFlagsBits.Speak,
        PermissionFlagsBits.Stream,
        PermissionFlagsBits.PrioritySpeaker,
        PermissionFlagsBits.MoveMembers,
        PermissionFlagsBits.MuteMembers,
        PermissionFlagsBits.DeafenMembers,
        PermissionFlagsBits.ManageChannels,
        PermissionFlagsBits.ManageRoles,
      ],
    },
  ];
}

async function createTempChannel(member, config) {
  const guild = member.guild;
  const parentId = config.categoryId || member.voice.channel?.parentId || null;
  const saved = getOwnerSettings(member.id);
  const name = saved?.name || formatName(config.nameTemplate, member);
  const userLimit = Number(saved?.userLimit ?? config.userLimit ?? 0) || 0;
  const bitrate = saved?.bitrate || null;
  const rtcRegion = saved?.rtcRegion || null;
  const locked = Boolean(saved?.locked);
  const permissionOverwrites = buildPermissionOverwrites(
    guild,
    member.id,
    saved,
    locked
  );

  const channel = await guild.channels.create({
    name,
    type: ChannelType.GuildVoice,
    parent: parentId,
    userLimit,
    bitrate: bitrate || undefined,
    rtcRegion: rtcRegion || undefined,
    permissionOverwrites,
  });

  ownerToChannel.set(member.id, channel.id);
  channelToOwner.set(channel.id, member.id);

  setOwnerSettings(member.id, getChannelSettings(channel));

  await member.voice.setChannel(channel);
  return channel;
}

async function handleJoinTrigger(member, config) {
  const existingId = ownerToChannel.get(member.id);
  if (existingId) {
    const existing = member.guild.channels.cache.get(existingId);
    if (existing) {
      await member.voice.setChannel(existing);
      return;
    }
    ownerToChannel.delete(member.id);
  }

  await createTempChannel(member, config);
}

async function handleCleanup(channelId, guild) {
  if (!channelToOwner.has(channelId)) return;

  const channel = guild.channels.cache.get(channelId);
  if (!channel || channel.type !== ChannelType.GuildVoice) {
    channelToOwner.delete(channelId);
    return;
  }

  if (channel.members.size === 0) {
    const ownerId = channelToOwner.get(channelId);
    channelToOwner.delete(channelId);
    if (ownerId) ownerToChannel.delete(ownerId);
    await channel.delete("Temp VC empty");
  }
}

function setupTempVc(client) {
  client.on("voiceStateUpdate", async (oldState, newState) => {
    try {
      const config = loadConfig();
      if (!config.enabled) return;

      const triggerId = config.triggerChannelId;
      if (!triggerId) return;

      const joinedTrigger = newState.channelId === triggerId;
      if (joinedTrigger && newState.member) {
        await handleJoinTrigger(newState.member, config);
      }

      if (oldState.channelId && oldState.channelId !== newState.channelId) {
        await handleCleanup(oldState.channelId, oldState.guild);
      }
    } catch (error) {
      console.error("Temp VC voiceStateUpdate failed", error);
      logError(error, {
        type: "temp-vc",
        event: "voiceStateUpdate",
        guildId: newState.guild?.id,
        userId: newState.member?.id,
      });
    }
  });

  client.on("channelUpdate", (oldChannel, newChannel) => {
    try {
      if (newChannel.type !== ChannelType.GuildVoice) return;
      const ownerId = channelToOwner.get(newChannel.id);
      if (!ownerId) return;

      const settings = getChannelSettings(newChannel);
      setOwnerSettings(ownerId, settings);
    } catch (error) {
      console.error("Temp VC channelUpdate failed", error);
      logError(error, {
        type: "temp-vc",
        event: "channelUpdate",
        channelId: newChannel?.id,
        guildId: newChannel?.guild?.id,
      });
    }
  });
}

module.exports = {
  setupTempVc,
};
