const { SlashCommandBuilder } = require("discord.js");
const { buildReply } = require("../../../utils/commandTemplates");
const { buildBaseContext } = require("../../../utils/commandContext");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("avatar")
    .setDescription("Show a user's avatar")
    .addUserOption((option) =>
      option.setName("user").setDescription("Target user")
    ),
  async execute(interaction) {
    const user = interaction.options.getUser("user") || interaction.user;
    const avatarUrl = user.displayAvatarURL({ size: 1024, extension: "png" });

    const values = buildBaseContext({
      user,
      member: interaction.guild?.members.cache.get(user.id),
      guild: interaction.guild,
      channel: interaction.channel,
      prefix: process.env.COMMAND_PREFIX || "!",
    });
    values["avatar.url"] = avatarUrl;
    const reply = buildReply("avatar", values);

    const payload = { content: reply.content };
    if (reply.embeds) payload.embeds = reply.embeds;
    await interaction.reply(payload);
  },
};
