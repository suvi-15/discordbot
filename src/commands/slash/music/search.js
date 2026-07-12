const { SlashCommandBuilder, ActionRowBuilder, StringSelectMenuBuilder } = require("discord.js");
const { musicEmbed, musicErrorEmbed } = require("../../../features/music/musicEmbeds");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("search")
    .setDescription("Search for a song from YouTube")
    .addStringOption((option) =>
      option
        .setName("query")
        .setDescription("The song you want to search")
        .setRequired(true)
    ),
  async execute(interaction) {
    const channel = await interaction.client.getMusicChannel(interaction);
    if (!channel) return;

    const player = await interaction.client.connectMusicPlayer(interaction.channel, channel).catch((error) => {
      console.error("Failed to connect music player in /search:", error);
      return null;
    });
    if (!player) {
      return interaction.reply({
        embeds: [musicErrorEmbed("Nie udało się dołączyć do kanału głosowego.")],
        ephemeral: true,
      });
    }

    if (!interaction.client.hasConnectedMusicNode?.()) {
      return interaction.reply({
        embeds: [musicErrorEmbed("Połączyłem się z kanałem głosowym, ale Lavalink jest offline.")],
        ephemeral: true,
      });
    }

    if (channel.type === 13) {
      setTimeout(() => {
        if (interaction.guild.members.me.voice.suppress) {
          try {
            interaction.guild.members.me.voice.setSuppressed(false);
          } catch (e) {
            interaction.guild.members.me.voice.setRequestToSpeak(true);
          }
        }
      }, 2000);
    }

    await interaction.deferReply().catch(() => {});

    const query = interaction.options.getString("query", true);
    let res = await player.search(query, interaction.user).catch((err) => {
      console.error(err);
      return { loadType: "error" };
    });

    if (res.loadType === "error" || res.loadType === "empty") {
      if (!player.queue.current) player.destroy();
      return interaction.editReply({
        embeds: [musicErrorEmbed("There was an error while searching or no results found.")],
      });
    }

    let max = 10;
    if (res.tracks.length < max) max = res.tracks.length;

    let results = res.tracks
      .slice(0, max)
      .map((track, index) => `${++index} - [${track.title}](${track.uri})`)
      .join("\n");

    const options = res.tracks.slice(0, max).map((track, index) => {
      return {
        label: track.title.substring(0, 100),
        value: `${index}`,
        description: `Duration: ${require("pretty-ms")(track.duration, { colonNotation: true })}`
      };
    });

    const menu = new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId("search_select")
        .setPlaceholder("Select a song")
        .addOptions(options)
    );

    const embed = musicEmbed(`**Results for \`${query}\`**\n\n${results}`)
      .setFooter({ text: "Select a song from the dropdown menu below." });

    const msg = await interaction.editReply({ embeds: [embed], components: [menu] });

    const collector = msg.createMessageComponentCollector({
      filter: (i) => i.user.id === interaction.user.id,
      time: 60000,
    });

    collector.on("collect", async (i) => {
      if (i.customId === "search_select") {
        await i.deferUpdate();
        const selected = res.tracks[parseInt(i.values[0])];
        
        player.queue.add(selected);
        if (!player.playing && !player.paused && !player.queue.size) {
          player.play();
        }

        const selectedEmbed = musicEmbed(`**Added to queue:** [${selected.title}](${selected.uri})`);
        
        await interaction.editReply({ embeds: [selectedEmbed], components: [] });
        collector.stop("selected");
      }
    });

    collector.on("end", (collected, reason) => {
      if (reason !== "selected") {
        interaction.editReply({ components: [] }).catch(() => {});
        if (!player.queue.current) player.destroy();
      }
    });
  },
};
