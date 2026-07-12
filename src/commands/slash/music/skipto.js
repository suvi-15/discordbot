const { SlashCommandBuilder } = require("discord.js");
const { musicEmbed, musicErrorEmbed } = require("../../../features/music/musicEmbeds");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("skipto")
    .setDescription("Skip to a specific song in the queue")
    .addNumberOption((option) =>
      option
        .setName("number")
        .setDescription("The number of tracks to skipto")
        .setRequired(true)
    ),
  async execute(interaction) {
    const channel = await interaction.client.getMusicChannel(interaction);
    if (!channel) return;

    const player = interaction.client.manager?.players.get(interaction.guild.id);

    if (!player) {
      return interaction.reply({
        embeds: [musicErrorEmbed("I'm not in a channel.")],
        ephemeral: true,
      });
    }

    await interaction.deferReply();

    const args = interaction.options.getNumber("number");
    const position = Number(args);

    try {
      if (!position || position < 0 || position > player.queue.size) {
        return interaction.editReply({
          embeds: [musicErrorEmbed("Invalid position!")],
        });
      }

      player.queue.remove(0, position - 1);
      player.stop();

      return interaction.editReply({
        embeds: [musicEmbed(`✅ | Skipped to position ${position}`)],
      });
    } catch {
      if (position === 1) {
        player.stop();
      }
      return interaction.editReply({
        embeds: [musicEmbed(`✅ | Skipped to position ${position}`)],
      });
    }
  },
};
