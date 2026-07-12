const { SlashCommandBuilder } = require("discord.js");
const { musicEmbed, musicErrorEmbed } = require("../../../features/music/musicEmbeds");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("247")
    .setDescription("24/7 in voice channel (toggle)"),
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

    let twentyFourSevenEmbed = musicEmbed();
    const twentyFourSeven = player.get("twentyFourSeven");
    player.set("requester", interaction.user);

    if (!twentyFourSeven || twentyFourSeven === false) {
      player.set("twentyFourSeven", true);
    } else {
      player.set("twentyFourSeven", false);
    }
    
    twentyFourSevenEmbed
      .setDescription(`**24/7 is** \`${!twentyFourSeven ? "ON" : "OFF"}\``)
      .setFooter({
        text: `The bot will ${!twentyFourSeven ? "now stay in" : "now leave"} the voice channel when the queue ends.`
      });
      
    console.warn(
      `Player: ${player.guildId} | [24/7] has been [${!twentyFourSeven ? "ENABLED" : "DISABLED"}] in ${
        interaction.client.guilds.cache.get(player.guildId)?.name || "a guild"
      }`
    );

    return interaction.reply({ embeds: [twentyFourSevenEmbed] });
  },
};
