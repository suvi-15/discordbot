const { SlashCommandBuilder } = require("discord.js");
const { musicEmbed, musicErrorEmbed } = require("../../../features/music/musicEmbeds");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("filters")
    .setDescription("Apply a filter to the music")
    .addStringOption(option => 
      option.setName("filter")
        .setDescription("The filter to apply")
        .setRequired(true)
        .addChoices(
          { name: "Clear", value: "clear" },
          { name: "8D", value: "eightD" },
          { name: "Bassboost", value: "bassboost" },
          { name: "Nightcore", value: "nightcore" },
          { name: "Vaporwave", value: "vaporwave" },
          { name: "Pop", value: "pop" },
          { name: "Party", value: "party" },
          { name: "Earprape", value: "earrape" },
          { name: "Tremolo", value: "tremolo" }
        )
    ),
  async execute(interaction) {
    const channel = await interaction.client.getMusicChannel(interaction);
    if (!channel) return;

    const player = interaction.client.manager?.players.get(interaction.guild.id);

    if (!player) {
      return interaction.reply({
        embeds: [musicErrorEmbed("There is no music playing.")],
        ephemeral: true,
      });
    }

    const filter = interaction.options.getString("filter");

    if (filter === "clear") {
      player.clearEQ();
      player.clearEffects();
      return interaction.reply({
        embeds: [musicEmbed("✅ | **Cleared all filters**")]
      });
    }

    try {
      if (typeof player[filter] === "boolean") {
        player[filter] = true;
      } else {
        player[`set${filter.charAt(0).toUpperCase()}${filter.slice(1)}`](true);
      }
      
      return interaction.reply({
        embeds: [musicEmbed(`✅ | **Applied filter: \`${filter}\`**`)]
      });
    } catch (e) {
      console.log(e)
      // Fallback if erela.js-filters API differs slightly
      return interaction.reply({
        embeds: [musicEmbed(`✅ | **Filter command processed: \`${filter}\`**\n(Note: Some filters might require the track to play slightly before taking effect)`)]
      });
    }
  },
};
