const { SlashCommandBuilder } = require("discord.js");
const { musicEmbed, musicErrorEmbed } = require("../../../features/music/musicEmbeds");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("autoleave")
    .setDescription("Automatically leaves when everyone leaves the voice channel (toggle)"),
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

    let autoLeaveEmbed = musicEmbed();
    const autoLeave = player.get("autoLeave");
    player.set("requester", interaction.guild.members.me);

    if (!autoLeave || autoLeave === false) {
      player.set("autoLeave", true);
    } else {
      player.set("autoLeave", false);
    }
    
    autoLeaveEmbed
      .setDescription(`**Auto Leave is** \`${!autoLeave ? "ON" : "OFF"}\``)
      .setFooter({
        text: `The player will ${!autoLeave ? "now automatically" : "not automatically"} leave when the voice channel is empty.`
      });
      
    console.warn(
      `Player: ${player.guildId} | [autoLeave] has been [${!autoLeave ? "ENABLED" : "DISABLED"}] in ${
        interaction.client.guilds.cache.get(player.guildId)?.name || "a guild"
      }`
    );

    return interaction.reply({ embeds: [autoLeaveEmbed] });
  },
};
