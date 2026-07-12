const { SlashCommandBuilder } = require("discord.js");
const { buildReply } = require("../../../utils/commandTemplates");
const { buildBaseContext } = require("../../../utils/commandContext");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("userinfo")
    .setDescription("Show user information")
    .addUserOption((option) =>
      option.setName("user").setDescription("Target user")
    ),
  async execute(interaction) {
    const user = interaction.options.getUser("user") || interaction.user;
    const member = interaction.inGuild()
      ? await interaction.guild.members
          .fetch(user.id)
          .catch(() => interaction.guild.members.cache.get(user.id))
      : null;

    const values = buildBaseContext({
      user,
      member,
      guild: interaction.guild,
      channel: interaction.channel,
      prefix: process.env.COMMAND_PREFIX || "!",
    });
    const reply = buildReply("userinfo", values);

    const payload = { content: reply.content };
    if (reply.embeds) payload.embeds = reply.embeds;
    await interaction.reply(payload);
  },
};
