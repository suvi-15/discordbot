const { SlashCommandBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js");
const { musicEmbed, musicErrorEmbed } = require("../../../features/music/musicEmbeds");
const { escapeMarkdown } = require("discord.js");
const load = require("lodash");
const pms = require("pretty-ms");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("queue")
    .setDescription("Shows the current queue")
    .addNumberOption(option => 
      option.setName("page")
        .setDescription("Page number")
        .setRequired(false)
    ),
  async execute(interaction) {
    const channel = await interaction.client.getMusicChannel(interaction);
    if (!channel) return;

    const player = interaction.client.manager?.players.get(interaction.guild.id);

    if (!player) {
      return interaction.reply({
        embeds: [musicErrorEmbed("There are no songs in the queue.")],
        ephemeral: true,
      });
    }

    if (!player.playing) {
      return interaction.reply({ 
        embeds: [musicEmbed("There's nothing playing.")], 
        ephemeral: true 
      });
    }

    await interaction.deferReply().catch(() => {});

    if (!player.queue.size || player.queue.size === 0) {
      let song = player.queue.current;
      let title = escapeMarkdown(song.title).replace(/[\[\]]/g, "");
      const queueEmbed = musicEmbed(`**♪ | Now playing:** [${title}](${song.uri})`)
        .addFields(
          {
            name: "Duration",
            value: song.isStream
              ? `\`LIVE\``
              : `\`${pms(player.position, { colonNotation: true })} / ${pms(song.duration, { colonNotation: true })}\``,
            inline: true,
          },
          {
            name: "Volume",
            value: `\`${player.volume}\``,
            inline: true,
          },
          {
            name: "Total Tracks",
            value: `\`${player.queue.totalSize - 1}\``,
            inline: true,
          }
        );

      return interaction.editReply({ embeds: [queueEmbed] });
    }

    let queueDuration = player.queue.duration.valueOf();
    if (player.queue.current.isStream) {
      queueDuration -= player.queue.current.duration;
    }
    for (let i = 0; i < player.queue.length; i++) {
      if (player.queue[i].isStream) {
        queueDuration -= player.queue[i].duration;
      }
    }

    const mapping = player.queue.map(
      (t, i) => `\` ${++i} \` [${t.title}](${t.uri}) [${t.requester}]`
    );

    const chunk = load.chunk(mapping, 10);
    const pages = chunk.map((s) => s.join("\n"));
    let page = interaction.options.getNumber("page");
    if (!page) page = 0;
    if (page) page = page - 1;
    if (page >= pages.length) page = 0;
    if (page < 0) page = 0;

    let song = player.queue.current;
    let title = escapeMarkdown(song.title).replace(/[\[\]]/g, "");
    const embedBase = musicEmbed(
      `**♪ | Now playing:** [${title}](${song.uri}) [${song.requester}]\n\n**Queued Tracks**\n${pages[page]}`
    ).addFields(
      {
        name: "Track Duration",
        value: song.isStream
          ? `\`LIVE\``
          : `\`${pms(player.position, { colonNotation: true })} / ${pms(song.duration, { colonNotation: true })}\``,
        inline: true,
      },
      {
        name: "Total Tracks Duration",
        value: `\`${pms(queueDuration, { colonNotation: true })}\``,
        inline: true,
      },
      {
        name: "Total Tracks",
        value: `\`${player.queue.totalSize - 1}\``,
        inline: true,
      }
    ).setFooter({ text: `Page ${page + 1}/${pages.length}` });

    if (player.queue.size < 11 || player.queue.totalSize < 11) {
      return interaction.editReply({ embeds: [embedBase] }).catch(() => {});
    }

    const buttonOne = new ButtonBuilder()
      .setCustomId("queue_cmd_but_1_app")
      .setEmoji("⏭️")
      .setStyle(ButtonStyle.Primary);
    const buttonTwo = new ButtonBuilder()
      .setCustomId("queue_cmd_but_2_app")
      .setEmoji("⏮️")
      .setStyle(ButtonStyle.Primary);

    const row = new ActionRowBuilder().addComponents([buttonTwo, buttonOne]);

    const msg = await interaction.editReply({
      embeds: [embedBase],
      components: [row],
    }).catch(() => null);
    
    if (!msg) return;

    const collector = interaction.channel.createMessageComponentCollector({
      filter: (b) => {
        if (b.user.id === interaction.user.id) return true;
        b.reply({ content: `Only **${interaction.user.tag}** can use this button.`, ephemeral: true }).catch(() => {});
        return false;
      },
      time: 60000 * 5,
      idle: 30e3,
    });

    collector.on("collect", async (button) => {
      await button.deferUpdate().catch(() => {});
      
      if (button.customId === "queue_cmd_but_1_app") {
        page = page + 1 < pages.length ? ++page : 0;
      } else if (button.customId === "queue_cmd_but_2_app") {
        page = page > 0 ? --page : pages.length - 1;
      } else {
        return;
      }

      embedBase.setDescription(`**♪ | Now playing:** [${title}](${song.uri}) [${song.requester}]\n\n**Queued Tracks**\n${pages[page]}`)
        .setFooter({ text: `Page ${page + 1}/${pages.length}` });
      
      await interaction.editReply({
        embeds: [embedBase],
        components: [row],
      }).catch(() => {});
    });
  },
};
