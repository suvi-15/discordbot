const { SlashCommandBuilder } = require("discord.js");
const { musicEmbed, musicErrorEmbed } = require("../../../features/music/musicEmbeds");
const { hasCustomPermission } = require("../../../utils/customPermissions");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("volume")
    .setDescription("Change the volume of the current song.")
    .addNumberOption((option) =>
      option
        .setName("amount")
        .setDescription("Amount of volume you want to change. Ex: 10")
        .setRequired(false)
    ),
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
        embeds: [musicErrorEmbed("There is no music playing.")],
        ephemeral: true,
      });
    }

    let vol = interaction.options.getNumber("amount");
    if (!vol || vol < 1 || vol > 125) {
      return interaction.reply({
        embeds: [musicEmbed(`:loud_sound: | Current volume **${player.volume}**`)],
      });
    }

    player.setVolume(vol);
    return interaction.reply({
      embeds: [musicEmbed(`:loud_sound: | Successfully set volume to **${player.volume}**`)],
    });
  },
};
