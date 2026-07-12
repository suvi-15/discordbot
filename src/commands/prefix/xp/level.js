const { EmbedBuilder } = require("discord.js");
const { getUser, getRank } = require("../../../features/xp/db");
const { progress } = require("../../../features/xp/xp");

module.exports = {
  name: "level",
  aliases: ["lvl", "poziom"],
  description: "Sprawdź swój poziom lub poziom innego użytkownika",
  async execute(message, args) {
    let target = message.mentions.users.first() || null;
    if (!target && args?.[0]) {
      target = await message.client.users.fetch(args[0]).catch(() => null);
    }
    if (!target) {
      target = message.author;
    }

    const u = getUser(message.guild.id, target.id);
    const p = progress(u.xp, u.level);
    const rank = getRank(message.guild.id, target.id);

    const bar = makeBar(p.xpIntoLevel, p.xpForNext);

    const embed = new EmbedBuilder()
      .setColor(0x5865f2)
      .setAuthor({ name: target.username, iconURL: target.displayAvatarURL() })
      .setTitle(`Poziom ${u.level}`)
      .addFields(
        { name: "XP", value: `${u.xp}`, inline: true },
        { name: "Do następnego", value: `${p.xpIntoLevel} / ${p.xpForNext}`, inline: true },
        { name: "Ranking", value: `#${rank ?? "—"}`, inline: true },
        { name: "Postęp", value: bar }
      );

    await message.reply({ embeds: [embed] });
  },
};

function makeBar(cur, total, size = 20) {
  const pct = Math.max(0, Math.min(1, total ? cur / total : 0));
  const filled = Math.round(pct * size);
  return "▰".repeat(filled) + "▱".repeat(size - filled) + `  ${Math.round(pct * 100)}%`;
}
