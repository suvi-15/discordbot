const { SlashCommandBuilder } = require("discord.js");
const { musicEmbed, musicErrorEmbed } = require("../../../features/music/musicEmbeds");

async function waitForBotVoiceChannel(guild, channelId, timeoutMs = 5000) {
  const startedAt = Date.now();

  while (Date.now() - startedAt < timeoutMs) {
    const me = guild.members.me || (await guild.members.fetchMe().catch(() => null));

    if (me?.voice?.channelId === channelId) {
      return true;
    }

    await new Promise((resolve) => setTimeout(resolve, 250));
  }

  return false;
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName("summon")
    .setDescription("Summons the bot to the channel."),
  async execute(interaction) {
    const channel = await interaction.client.getMusicChannel(interaction);
    if (!channel) return;

    try {
      await interaction.deferReply();

      const player = await interaction.client.connectMusicPlayer(interaction.channel, channel).catch((error) => {
        console.error("Failed to connect music player in /summon:", error);
        return null;
      });

      if (!player) {
        return interaction.editReply({
          embeds: [musicErrorEmbed("Nie udało się dołączyć do kanału głosowego.")],
        });
      }

      const joined = await waitForBotVoiceChannel(interaction.guild, channel.id);
      if (!joined) {
        return interaction.editReply({
          embeds: [musicErrorEmbed("Bot nie dołączył do kanału głosowego.")],
        });
      }

      return interaction.editReply({
        embeds: [musicEmbed(`:thumbsup: | **Joined <#${channel.id}>.**`)],
      });
    } catch (error) {
      console.error("/summon voice join failed:", error);

      if (interaction.deferred || interaction.replied) {
        return interaction.editReply({
          embeds: [musicErrorEmbed("Nie udało się dołączyć do kanału głosowego.")],
        });
      }

      return interaction.reply({
        embeds: [musicErrorEmbed("Nie udało się dołączyć do kanału głosowego.")],
        ephemeral: true,
      });
    }
  },
};
