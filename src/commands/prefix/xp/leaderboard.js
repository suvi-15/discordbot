const { EmbedBuilder } = require("discord.js");
const { getLeaderboard } = require("../../../features/xp/db");

module.exports = {
  name: "scoreboard",
  aliases: ["top", "ranking"],
  description: "Ranking użytkowników wg XP",
  async execute(message, args) {
    const top = getLeaderboard(message.guild.id, 10);
    if (top.length === 0) {
      await message.reply("Ranking jest pusty.");
      return;
    }
    const medals = ["🥇", "🥈", "🥉"];
    const lines = await Promise.all(
      top.map(async (row, i) => {
        const tag = medals[i] || `\`#${i + 1}\``;
        const user = await message.client.users
          .fetch(row.user_id)
          .catch(() => null);
        const name = user ? user.username : `Użytkownik ${row.user_id}`;
        return `${tag} **${name}** — lvl ${row.level} • ${row.xp} XP`;
      })
    );
    const embed = new EmbedBuilder()
      .setColor(0xf1c40f)
      .setTitle(`🏆 Ranking — ${message.guild.name}`)
      .setDescription(lines.join("\n"));
    await message.reply({ embeds: [embed] });
  },
};
