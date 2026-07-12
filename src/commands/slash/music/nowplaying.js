const { SlashCommandBuilder } = require("discord.js");
const { musicEmbed, musicErrorEmbed } = require("../../../features/music/musicEmbeds");
const { escapeMarkdown } = require("discord.js");
const prettyMilliseconds = require("pretty-ms");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("nowplaying")
    .setDescription("Shows the song currently playing in the voice channel."),
  async execute(interaction) {
    const channel = await interaction.client.getMusicChannel(interaction);
    if (!channel) return;

    const player = interaction.client.manager?.players.get(interaction.guild.id);

    if (!player) {
      return interaction.reply({
        embeds: [musicErrorEmbed("The bot isn't in a channel.")],
        ephemeral: true,
      });
    }

    if (!player.playing) {
      return interaction.reply({
        embeds: [musicErrorEmbed("There's nothing playing.")],
        ephemeral: true,
      });
    }

    const song = player.queue.current;
    let title = escapeMarkdown(song.title).replace(/[\[\]]/g, "");

    const embed = musicEmbed(`[${title}](${song.uri})`)
      .setAuthor({ name: "Now Playing" })
      .addFields([
        {
          name: "Requested by",
          value: `<@${song.requester.id || song.requester}>`,
          inline: true,
        },
        {
          name: "Duration",
          value: song.isStream
            ? `\`LIVE\``
            : `\`${prettyMilliseconds(player.position, {
                secondsDecimalDigits: 0,
              })} / ${prettyMilliseconds(song.duration, {
                secondsDecimalDigits: 0,
              })}\``,
          inline: true,
        },
      ]);
      
    try {
      embed.setThumbnail(song.displayThumbnail("maxresdefault"));
    } catch(e) {
      if (song.thumbnail) embed.setThumbnail(song.thumbnail);
    }

    return interaction.reply({ embeds: [embed] });
  },
};
