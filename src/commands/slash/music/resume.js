const { SlashCommandBuilder } = require("discord.js");
const { musicEmbed, musicErrorEmbed } = require("../../../features/music/musicEmbeds");
const { hasCustomPermission } = require("../../../utils/customPermissions");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("resume")
    .setDescription("Resume current track"),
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
        embeds: [musicErrorEmbed("There is no song playing right now.")],
        ephemeral: true,
      });
    }

    if (!player.paused) {
      return interaction.reply({
        embeds: [musicErrorEmbed("Current track is already resumed")],
        ephemeral: true,
      });
    }

    player.pause(false);
    return interaction.reply({
      embeds: [musicEmbed(`⏯ **Resumed!**`)],
    });
  },
};
