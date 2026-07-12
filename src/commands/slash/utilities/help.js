const { SlashCommandBuilder } = require("discord.js");
const { buildHelpState, buildHelpPayload, attachHelpCollector } = require("../../../utils/helpMenu");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("help")
    .setDescription("Wyświetla wszystkie komendy według kategorii"),
  async execute(interaction) {
    const prefix = process.env.COMMAND_PREFIX || "!";
    const state = buildHelpState(prefix);
    const payload = buildHelpPayload(state, state.activeCategory);
    const message = await interaction.reply({
      ...payload,
      fetchReply: true,
    });

    attachHelpCollector(message, state, interaction.user.id);
  },
};
