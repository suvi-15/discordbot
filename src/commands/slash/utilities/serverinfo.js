const { SlashCommandBuilder } = require("discord.js");
const { buildReply } = require("../../../utils/commandTemplates");
const { buildBaseContext } = require("../../../utils/commandContext");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("serverinfo")
    .setDescription("Show server information"),
  async execute(interaction) {
    if (!interaction.inGuild()) {
      await interaction.reply("This command only works in a server.");
      return;
    }

    const guild = interaction.guild;
    const owner = await guild.fetchOwner().catch(() => null);

    const values = buildBaseContext({
      user: interaction.user,
      member: interaction.member,
      guild,
      channel: interaction.channel,
      prefix: process.env.COMMAND_PREFIX || "!",
    });
    values["guild.owner"] = owner?.user?.tag || values["guild.owner"];
    const reply = buildReply("serverinfo", values);

    const payload = { content: reply.content };
    if (reply.embeds) payload.embeds = reply.embeds;
    await interaction.reply(payload);
  },
};
