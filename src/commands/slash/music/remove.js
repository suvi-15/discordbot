const { SlashCommandBuilder } = require("discord.js");
const { musicEmbed, musicErrorEmbed } = require("../../../features/music/musicEmbeds");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("remove")
    .setDescription("Remove track you don't want from queue")
    .addNumberOption((option) =>
      option
        .setName("number")
        .setDescription("Enter track number.")
        .setRequired(true)
    ),
  async execute(interaction) {
    const channel = await interaction.client.getMusicChannel(interaction);
    if (!channel) return;

    const player = interaction.client.manager?.players.get(interaction.guild.id);

    if (!player) {
      return interaction.reply({
        embeds: [musicErrorEmbed("There are no songs to remove.")],
        ephemeral: true,
      });
    }

    await interaction.deferReply();

    const args = interaction.options.getNumber("number");
    const position = Number(args) - 1;

    if (position >= player.queue.size) {
      return interaction.editReply({
        embeds: [musicEmbed(`Current queue has only **${player.queue.size}** track(s)`)]
      });
    }

    const song = player.queue[position];
    player.queue.remove(position);

    const number = position + 1;
    return interaction.editReply({
      embeds: [musicEmbed(`Removed track number **${number}** from queue`)],
    });
  },
};
