const { SlashCommandBuilder, EmbedBuilder } = require("discord.js");
const { getLeaderboard } = require("../../../features/xp/db");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("scoreboard")
    .setDescription("Ranking użytkowników wg XP"),

  async execute(interaction) {
    const top = getLeaderboard(interaction.guildId, 10);
    if (top.length === 0) {
      await interaction.reply("Ranking jest pusty.");
      return;
    }
    const medals = ["🥇", "🥈", "🥉"];
    const lines = await Promise.all(
      top.map(async (row, i) => {
        const tag = medals[i] || `\`#${i + 1}\``;
        const user = await interaction.client.users
          .fetch(row.user_id)
          .catch(() => null);
        const name = user ? user.username : `Użytkownik ${row.user_id}`;
        return `${tag} **${name}** — lvl ${row.level} • ${row.xp} XP`;
      })
    );
    const embed = new EmbedBuilder()
      .setColor(0xf1c40f)
      .setTitle(`🏆 Ranking — ${interaction.guild.name}`)
      .setDescription(lines.join("\n"));
    await interaction.reply({ embeds: [embed] });
  },
};
