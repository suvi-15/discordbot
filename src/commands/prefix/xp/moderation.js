const { PermissionFlagsBits, ChannelType } = require("discord.js");
const { getUser, setUserXp, updateSettings } = require("../../../features/xp/db");
const { cumulativeXpForLevel } = require("../../../features/xp/xp");
const { applyLevelRoles } = require("../../../features/xp/roles");

module.exports = {
  name: "xp",
  description: "Komendy moderatorskie systemu XP",
  async execute(message, args) {
    if (!message.member.permissions.has(PermissionFlagsBits.ManageGuild)) {
      return message.reply("❌ Nie masz uprawnień do używania tej komendy (wymagane Zarządzanie Serwerem).");
    }

    const sub = args[0]?.toLowerCase();
    if (!sub || !["add", "remove", "set", "reset", "kanal-levelup", "ogloszenia"].includes(sub)) {
      return message.reply(
        "ℹ️ Użycie: \n" +
        `• \`${process.env.COMMAND_PREFIX || "!"}xp add <@użytkownik> <ilość>\`\n` +
        `• \`${process.env.COMMAND_PREFIX || "!"}xp remove <@użytkownik> <ilość>\`\n` +
        `• \`${process.env.COMMAND_PREFIX || "!"}xp set <@użytkownik> <ilość>\`\n` +
        `• \`${process.env.COMMAND_PREFIX || "!"}xp reset <@użytkownik>\`\n` +
        `• \`${process.env.COMMAND_PREFIX || "!"}xp kanal-levelup [#kanał/wyłącz]\`\n` +
        `• \`${process.env.COMMAND_PREFIX || "!"}xp ogloszenia <true/false>\``
      );
    }

    const guildId = message.guild.id;

    if (["add", "remove", "set", "reset"].includes(sub)) {
      let targetUser = message.mentions.users.first() || null;
      if (!targetUser && args[1]) {
        targetUser = await message.client.users.fetch(args[1]).catch(() => null);
      }

      if (!targetUser) {
        return message.reply("❌ Musisz oznaczyć użytkownika lub podać jego ID.");
      }

      let amount = 0;
      if (sub !== "reset") {
        amount = parseInt(args[2]);
        if (isNaN(amount) || amount < 0) {
          return message.reply("❌ Podaj prawidłową, dodatnią liczbę XP.");
        }
      }

      const cur = getUser(guildId, targetUser.id);
      let newXp = cur.xp;
      if (sub === "add") newXp = cur.xp + amount;
      if (sub === "remove") newXp = Math.max(0, cur.xp - amount);
      if (sub === "set") newXp = amount;
      if (sub === "reset") newXp = 0;

      // przelicz poziom
      let lvl = 0;
      while (newXp >= cumulativeXpForLevel(lvl + 1)) lvl++;
      setUserXp(guildId, targetUser.id, newXp, lvl);

      // odśwież role
      const member = await message.guild.members.fetch(targetUser.id).catch(() => null);
      if (member) await applyLevelRoles(member, lvl);

      return message.reply(`✅ **${targetUser.username}** — XP: **${newXp}**, poziom: **${lvl}**`);
    }

    if (sub === "kanal-levelup") {
      const channelArg = args[1];
      if (!channelArg || channelArg.toLowerCase() === "wyłącz" || channelArg.toLowerCase() === "wylacz") {
        updateSettings(guildId, { level_up_channel: null });
        return message.reply("✅ Ogłoszenia awansów zostały wyłączone.");
      }

      let channel = message.mentions.channels.first() || null;
      if (!channel && channelArg) {
        channel = message.guild.channels.cache.get(channelArg) || null;
      }

      if (!channel || channel.type !== ChannelType.GuildText) {
        return message.reply("❌ Musisz oznaczyć kanał tekstowy lub podać jego ID.");
      }

      updateSettings(guildId, { level_up_channel: channel.id });
      return message.reply(`✅ Kanał ogłoszeń awansów ustawiony na: ${channel}`);
    }

    if (sub === "ogloszenia") {
      const valArg = args[1]?.toLowerCase();
      if (!valArg || !["true", "false", "on", "off", "włącz", "wyłącz", "wlacz", "wylacz"].includes(valArg)) {
        return message.reply("❌ Podaj wartość: true (włącz) lub false (wyłącz).");
      }

      const isEnabled = ["true", "on", "włącz", "wlacz"].includes(valArg);
      updateSettings(guildId, { announce_level_up: isEnabled ? 1 : 0 });
      return message.reply(`✅ Ogłoszenia awansów zostały **${isEnabled ? "włączone" : "wyłączone"}**.`);
    }
  },
};
