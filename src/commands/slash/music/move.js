const { SlashCommandBuilder } = require("discord.js");
const { musicEmbed, musicErrorEmbed } = require("../../../features/music/musicEmbeds");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("move")
    .setDescription("Moves track to a different position")
    .addIntegerOption((option) =>
      option
        .setName("track")
        .setDescription("The track number to move")
        .setRequired(true)
    )
    .addIntegerOption((option) =>
      option
        .setName("position")
        .setDescription("The position to move the track to")
        .setRequired(true)
    ),
  async execute(interaction) {
    const channel = await interaction.client.getMusicChannel(interaction);
    if (!channel) return;

    const player = interaction.client.manager?.players.get(interaction.guild.id);

    if (!player) {
      return interaction.reply({
        embeds: [musicErrorEmbed("There's nothing playing.")],
        ephemeral: true,
      });
    }

    const track = interaction.options.getInteger("track");
    const position = interaction.options.getInteger("position");

    let trackNum = Number(track) - 1;
    if (trackNum < 0 || trackNum > player.queue.length - 1) {
      return interaction.reply({
        embeds: [musicErrorEmbed("Invalid track number")],
        ephemeral: true
      });
    }

    let dest = Number(position) - 1;
    if (dest < 0 || dest > player.queue.length - 1) {
      return interaction.reply({
        embeds: [musicErrorEmbed("Invalid position number")],
        ephemeral: true
      });
    }

    const thing = player.queue[trackNum];
    player.queue.splice(trackNum, 1);
    player.queue.splice(dest, 0, thing);
    
    return interaction.reply({
      embeds: [musicEmbed(":white_check_mark: | **Moved track**")],
    });
  },
};
