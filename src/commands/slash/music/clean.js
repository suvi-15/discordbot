const { SlashCommandBuilder, EmbedBuilder } = require("discord.js");
const { musicEmbed } = require("../../../features/music/musicEmbeds");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("clean")
    .setDescription("Cleans the last 100 bot messages from channel.")
    .addIntegerOption((option) =>
      option
        .setName("number")
        .setDescription("Number of messages to delete.")
        .setMinValue(2)
        .setMaxValue(100)
        .setRequired(false)
    ),
  async execute(interaction) {
    await interaction.deferReply();
    let number = interaction.options.getInteger("number");
    number = number && number < 100 ? ++number : 100;

    interaction.channel.messages.fetch({ limit: number }).then((messages) => {
      const botMessages = [];
      messages.filter(m => m.author.id === interaction.client.user.id).forEach(msg => botMessages.push(msg));

      botMessages.shift(); // Remove the deferReply message
      
      interaction.channel.bulkDelete(botMessages, true).then(async (deletedMessages) => {
        messages = messages.filter(msg => !deletedMessages.has(msg.id));
        if (messages.size > 0) {
          console.log(`Deleting [${messages.size}] messages older than 14 days.`);
          for (const msg of messages.values()) {
            await msg.delete().catch(() => {});
          }
        }

        await interaction.editReply({
          embeds: [musicEmbed(`:white_check_mark: | Deleted ${botMessages.length} bot messages`)],
        });
        setTimeout(() => {
          interaction.deleteReply().catch(() => {});
        }, 5000);
      });
    });
  },
};
