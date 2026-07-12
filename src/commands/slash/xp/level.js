const { SlashCommandBuilder, EmbedBuilder } = require("discord.js");
const { getUser, getRank } = require("../../../features/xp/db");
const { progress } = require("../../../features/xp/xp");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("level")
    .setDescription("Sprawdź swój poziom lub poziom innego użytkownika")
    .addUserOption((o) =>
      o.setName("uzytkownik").setDescription("Kogo sprawdzić").setRequired(false)
    ),

  async execute(interaction) {
    const target = interaction.options.getUser("uzytkownik") || interaction.user;
    const u = getUser(interaction.guildId, target.id);
    const p = progress(u.xp, u.level);
    const rank = getRank(interaction.guildId, target.id);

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

    await interaction.reply({ embeds: [embed] });
  },
};

function makeBar(cur, total, size = 20) {
  const pct = Math.max(0, Math.min(1, total ? cur / total : 0));
  const filled = Math.round(pct * size);
  return "▰".repeat(filled) + "▱".repeat(size - filled) + `  ${Math.round(pct * 100)}%`;
}
