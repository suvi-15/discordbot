const { SlashCommandBuilder } = require("discord.js");
const { buildReply } = require("../../../utils/commandTemplates");
const { buildBaseContext } = require("../../../utils/commandContext");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("ping")
    .setDescription("Basic connectivity check"),
  async execute(interaction) {
    const sent = await interaction.reply({
      content: "Pinging...",
      fetchReply: true,
    });
    const latency = sent.createdTimestamp - interaction.createdTimestamp;
    const apiLatency = Math.round(interaction.client.ws.ping);

    const values = buildBaseContext({
      user: interaction.user,
      member: interaction.member,
      guild: interaction.guild,
      channel: interaction.channel,
      prefix: process.env.COMMAND_PREFIX || "!",
    });
    values.latency = latency;
    values.apiLatency = apiLatency;
    const reply = buildReply("ping", values);

    const payload = { content: reply.content ?? null };
    if (reply.embeds) payload.embeds = reply.embeds;
    await interaction.editReply(payload);
  },
};
