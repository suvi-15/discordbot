const { SlashCommandBuilder } = require("discord.js");
const { musicEmbed, musicErrorEmbed } = require("../../../features/music/musicEmbeds");
const { Rlyrics } = require("rlyrics");
const lyricsApi = new Rlyrics();

module.exports = {
  data: new SlashCommandBuilder()
    .setName("lyrics")
    .setDescription("Get the lyrics of a song")
    .addStringOption((option) =>
      option
        .setName("song")
        .setDescription("The song to get lyrics for")
        .setRequired(false)
    ),
  async execute(interaction) {
    await interaction.reply({
      embeds: [musicEmbed("🔎 | **Searching...**")],
    });

    const player = interaction.client.manager?.players.get(interaction.guild.id);
    const args = interaction.options.getString("song");

    if (!args && !player) {
      return interaction.editReply({
        embeds: [musicErrorEmbed("There's nothing playing and no song was provided.")],
      });
    }

    let currentTitle = "";
    if (!args) {
      currentTitle = player.queue.current.title;
      const phrasesToRemove = [
        "Full Video", "Full Audio", "Official Music Video", "Lyrics", "Lyrical Video",
        "Feat.", "Ft.", "Official", "Audio", "Video", "HD", "4K", "Remix", "Lyric Video", "Lyrics Video", "8K", 
        "High Quality", "Animation Video", "\\(Official Video\\. .*\\)", "\\(Music Video\\. .*\\)", "\\[NCS Release\\]",
        "Extended", "DJ Edit", "with Lyrics", "Karaoke", "Instrumental", "Live", "Acoustic", "Cover", "\\(feat\\. .*\\)"
      ];
      currentTitle = currentTitle
        .replace(new RegExp(phrasesToRemove.join('|'), 'gi'), '')
        .replace(/\s*([\[\(].*?[\]\)])?\s*(\|.*)?\s*(\*.*)?$/, '');
    }

    let query = args ? args : currentTitle;

    lyricsApi.search(query).then(async (lyricsData) => {
      if (lyricsData.length !== 0) {
        const url = lyricsData[0].url; // Get first result to keep it simple and avoid menus

        lyricsApi.find(url).then((lyrics) => {
          let lyricsText = lyrics.lyrics;

          const musixmatch_icon = 'https://upload.wikimedia.org/wikipedia/commons/thumb/e/e3/Musixmatch_logo_icon_only.svg/480px-Musixmatch_logo_icon_only.svg.png';
          let lyricsEmbed = musicEmbed(lyricsText)
            .setTitle(`${lyrics.name}`)
            .setURL(url)
            .setFooter({
              text: 'Lyrics provided by MusixMatch.',
              iconURL: musixmatch_icon
            });

          if (lyrics.icon) lyricsEmbed.setThumbnail(lyrics.icon);

          if (lyricsText.length === 0) {
            lyricsEmbed.setDescription(`**Unfortunately we're not authorized to show these lyrics.**`);
          }

          if (lyricsText.length > 4096) {
            lyricsEmbed.setDescription(lyricsText.substring(0, 4050) + "\n\n[...]Truncated, the lyrics were too long.");
          }

          return interaction.editReply({ embeds: [lyricsEmbed] });
        });
      } else {
        return interaction.editReply({
          embeds: [musicErrorEmbed(`No results found for \`${query}\`!\nMake sure you typed in your search correctly.`)],
        });
      }
    }).catch((err) => {
      console.error(err);
      return interaction.editReply({
        embeds: [musicErrorEmbed(`An unknown error has occured, please check your console.`)],
      });
    });
  },
};
