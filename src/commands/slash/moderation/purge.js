/**
 * Slash komenda: /purge
 * Masowo usuwa wiadomości z kanału.
 */

const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { checkPermissions, checkBotPermissions } = require('../../../features/moderation/utils/permissions');
const { logError } = require('../../../utils/logger');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('purge')
        .setDescription('Masowo usuwa wiadomości z kanału.')
        .addIntegerOption(option =>
            option.setName('liczba')
                .setDescription('Liczba wiadomości do usunięcia (1-100)')
                .setRequired(true)
                .setMinValue(1)
                .setMaxValue(100))
        .addUserOption(option =>
            option.setName('użytkownik')
                .setDescription('Usuń tylko wiadomości tego użytkownika')
                .setRequired(false))
        .addStringOption(option =>
            option.setName('filtr')
                .setDescription('Filtr wiadomości')
                .setRequired(false)
                .addChoices(
                    { name: 'Boty', value: 'bots' },
                    { name: 'Embedy', value: 'embeds' },
                    { name: 'Linki', value: 'links' },
                    { name: 'Obrazki', value: 'images' },
                )),

    async execute(interaction) {
        const amount = interaction.options.getInteger('liczba');
        const targetUser = interaction.options.getUser('użytkownik');
        const filterType = interaction.options.getString('filtr');

        // Walidacja
        const permCheck = checkPermissions(interaction.member, null, ['ManageMessages']);
        if (!permCheck.allowed) return interaction.reply({ content: permCheck.reason, ephemeral: true });

        const botCheck = checkBotPermissions(interaction.guild, ['ManageMessages']);
        if (!botCheck.allowed) return interaction.reply({ content: botCheck.reason, ephemeral: true });

        // Defer reply – bulk delete może chwilę zająć
        await interaction.deferReply({ ephemeral: false });

        try {
            const messages = await interaction.channel.messages.fetch({ limit: amount });

            let filtered = messages;

            if (targetUser) {
                filtered = messages.filter(msg => msg.author.id === targetUser.id);
            } else if (filterType === 'bots') {
                filtered = messages.filter(msg => msg.author.bot);
            } else if (filterType === 'embeds') {
                filtered = messages.filter(msg => msg.embeds.length > 0);
            } else if (filterType === 'links') {
                filtered = messages.filter(msg => /https?:\/\/\S+/i.test(msg.content));
            } else if (filterType === 'images') {
                filtered = messages.filter(msg =>
                    msg.attachments.some(a => a.contentType?.startsWith('image/')) ||
                    /\.(png|jpg|jpeg|gif|webp)(\?|$)/i.test(msg.content)
                );
            }

            if (filtered.size === 0) {
                return interaction.editReply('❌ Nie znaleziono pasujących wiadomości.');
            }

            const deleted = await interaction.channel.bulkDelete(filtered, true);

            const embed = new EmbedBuilder()
                .setColor(0x00FF00)
                .setDescription(`✅ Usunięto **${deleted.size}** wiadomości.`)
                .setFooter({ text: `Moderator: ${interaction.user.tag}` })
                .setTimestamp();

            await interaction.editReply({ embeds: [embed] });

            // Auto-usuń po 3 sekundach
            setTimeout(async () => {
                try {
                    await interaction.deleteReply();
                } catch {}
            }, 3000);
        } catch (err) {
            console.error('[/purge] Błąd:', err);
            logError(err, { type: 'slash', command: 'purge', userId: interaction.user?.id, guildId: interaction.guildId });
            await interaction.editReply('❌ Nie udało się usunąć wiadomości. Upewnij się, że nie są starsze niż 14 dni.');
        }
    },
};
