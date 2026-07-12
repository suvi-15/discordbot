const { SlashCommandBuilder } = require("discord.js");
const { musicEmbed, musicErrorEmbed } = require("../../../features/music/musicEmbeds");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("autopause")
    .setDescription("Automatically pause when everyone leaves the voice channel (toggle)"),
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

    let autoPauseEmbed = musicEmbed();
    const autoPause = player.get("autoPause");
    player.set("requester", interaction.guild.members.me);

    if (!autoPause || autoPause === false) {
      player.set("autoPause", true);
    } else {
      player.set("autoPause", false);
    }
    
    autoPauseEmbed
      .setDescription(`**Auto Pause is** \`${!autoPause ? "ON" : "OFF"}\``)
      .setFooter({
        text: `The player will ${!autoPause ? "now be automatically" : "no longer be"} paused when everyone leaves the voice channel.`
      });
      
    console.warn(
      `Player: ${player.guildId} | [AUTOPAUSE] has been [${!autoPause ? "ENABLED" : "DISABLED"}] in ${
        interaction.client.guilds.cache.get(player.guildId)?.name || "a guild"
      }`
    );

    return interaction.reply({ embeds: [autoPauseEmbed] });
  },
};
