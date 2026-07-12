const { buildHelpState, buildHelpPayload, attachHelpCollector } = require("../../../utils/helpMenu");

const prefix = process.env.COMMAND_PREFIX || "!";

module.exports = {
  name: "help",
  description: "Wyświetla wszystkie komendy według kategorii",
  async execute(message) {
    const state = buildHelpState(prefix);
    const payload = buildHelpPayload(state, state.activeCategory);
    const reply = await message.reply(payload);

    attachHelpCollector(reply, state, message.author.id);
  },
};
