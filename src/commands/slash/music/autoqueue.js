const { SlashCommandBuilder } = require("discord.js");
const { musicEmbed, musicErrorEmbed } = require("../../../features/music/musicEmbeds");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("autoqueue")
    .setDescription("Automatically add songs to the queue (toggle)"),
  async execute(interaction) {
    const channel = await interaction.client.getMusicChannel(interaction);
    if (!channel) return;

    const player = interaction.client.manager?.players.get(interaction.guild.id);

    if (!player) {
      return interaction.reply({
        embeds: [musicErrorEmbed("There's nothing playing in the queue")],
        ephemeral: true,
      });
    }

    let autoQueueEmbed = musicEmbed();
    const autoQueue = player.get("autoQueue");
    player.set("requester", interaction.guild.members.me);

    if (!autoQueue || autoQueue === false) {
      player.set("autoQueue", true);
    } else {
      player.set("autoQueue", false);
    }
    
    autoQueueEmbed
      .setDescription(`**Auto Queue is** \`${!autoQueue ? "ON" : "OFF"}\``)
      .setFooter({
        text: `Related music will ${!autoQueue ? "now be automatically" : "no longer be"} added to the queue.`
      });
      
    console.warn(
      `Player: ${player.guildId} | [AUTOQUEUE] has been [${!autoQueue ? "ENABLED" : "DISABLED"}] in ${
        interaction.client.guilds.cache.get(player.guildId)?.name || "a guild"
      }`
    );

    return interaction.reply({ embeds: [autoQueueEmbed] });
  },
};
