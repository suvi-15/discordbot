const { SlashCommandBuilder } = require("discord.js");
const { musicEmbed, musicErrorEmbed } = require("../../../features/music/musicEmbeds");
const { hasCustomPermission } = require("../../../utils/customPermissions");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("pause")
    .setDescription("Pauses the current playing track"),
  async execute(interaction) {
    if (!hasCustomPermission(interaction.member, 'dj')) {
      return interaction.reply({
        embeds: [musicErrorEmbed("Nie masz uprawnień DJ-a, by użyć tej komendy.")],
        ephemeral: true
      });
    }

    const channel = await interaction.client.getMusicChannel(interaction);
    if (!channel) return;

    const player = interaction.client.manager?.players.get(interaction.guild.id);

    if (!player) {
      return interaction.reply({
        embeds: [musicErrorEmbed("Nothing is playing.")],
        ephemeral: true,
      });
    }

    if (player.paused) {
      return interaction.reply({
        embeds: [musicErrorEmbed("Current playing track is already paused!")],
        ephemeral: true,
      });
    }

    player.pause(true);
    return interaction.reply({
      embeds: [musicEmbed(`⏸ | **Paused!**`)],
    });
  },
};
