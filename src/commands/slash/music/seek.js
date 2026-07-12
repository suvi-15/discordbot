const { SlashCommandBuilder } = require("discord.js");
const { musicEmbed, musicErrorEmbed } = require("../../../features/music/musicEmbeds");
const ms = require("ms");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("seek")
    .setDescription("Seek to a specific time in the current song.")
    .addStringOption((option) =>
      option
        .setName("time")
        .setDescription("The time to seek to. (e.g. 1m 30s)")
        .setRequired(true)
    ),
  async execute(interaction) {
    const channel = await interaction.client.getMusicChannel(interaction);
    if (!channel) return;

    const player = interaction.client.manager?.players.get(interaction.guild.id);

    if (!player) {
      return interaction.reply({
        embeds: [musicErrorEmbed("There is nothing playing right now.")],
        ephemeral: true,
      });
    }

    const time = interaction.options.getString("time");
    let timeMs = ms(time);
    
    if (!timeMs) {
      return interaction.reply({
        embeds: [musicErrorEmbed("Please provide a valid time format (e.g., 1m 30s, 1:30)")],
        ephemeral: true
      });
    }

    if (timeMs > player.queue.current.duration) {
      return interaction.reply({
        embeds: [musicErrorEmbed("The time provided is longer than the track's duration.")],
        ephemeral: true
      });
    }

    player.seek(timeMs);

    interaction.reply({
      embeds: [musicEmbed(`⏩ | **Seeked to \`${time}\`**`)],
    });
  },
};
