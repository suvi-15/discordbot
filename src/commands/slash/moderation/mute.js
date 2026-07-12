/**
 * Slash komenda: /mute
 * Wycisza użytkownika (Timeout).
 */

const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const {
    checkPermissions, checkBotPermissions, checkBotHierarchy,
    formatDuration, createDmEmbed
} = require('../../../features/moderation/utils/permissions');
const { logError } = require('../../../utils/logger');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('mute')
        .setDescription('Wycisza użytkownika na określony czas.')
        .addUserOption(option =>
            option.setName('użytkownik')
                .setDescription('Użytkownik do wyciszenia')
                .setRequired(true))
        .addIntegerOption(option =>
            option.setName('czas')
                .setDescription('Czas wyciszenia w minutach (domyślnie 60)')
                .setRequired(false)
                .setMinValue(1)
                .setMaxValue(40320)) // max 28 dni w minutach
        .addStringOption(option =>
            option.setName('powód')
                .setDescription('Powód wyciszenia')
                .setRequired(false)),

    async execute(interaction) {
        const target = interaction.options.getMember('użytkownik');

        if (!target) {
            return interaction.reply({ content: '❌ Użytkownik nie znajduje się na serwerze.', ephemeral: true });
        }

        const durationMinutes = interaction.options.getInteger('czas') || 60;
        const durationMs = durationMinutes * 60 * 1000;
        const reason = interaction.options.getString('powód') || 'Nie podano powodu';

        // Walidacja
        const permCheck = checkPermissions(interaction.member, target, ['ModerateMembers']);
        if (!permCheck.allowed) return interaction.reply({ content: permCheck.reason, ephemeral: true });

        const hierarchyCheck = checkBotHierarchy(interaction.guild, target);
        if (!hierarchyCheck.allowed) return interaction.reply({ content: hierarchyCheck.reason, ephemeral: true });

        const botCheck = checkBotPermissions(interaction.guild, ['ModerateMembers']);
        if (!botCheck.allowed) return interaction.reply({ content: botCheck.reason, ephemeral: true });

        try {
            await target.timeout(durationMs, `${reason} | Moderator: ${interaction.user.tag}`);

            const embed = new EmbedBuilder()
                .setColor(0xFFA500)
                .setTitle('🔇 Mute')
                .setDescription(`**${target.user.tag}** został wyciszony.`)
                .addFields(
                    { name: 'Czas', value: formatDuration(durationMs), inline: true },
                    { name: 'Moderator', value: interaction.user.tag, inline: true },
                    { name: 'Powód', value: reason, inline: true }
                )
                .setTimestamp();

            await interaction.reply({ embeds: [embed] });

            // DM
            try {
                const dmEmbed = createDmEmbed(interaction.guild.name, 'mute', reason, durationMs);
                await target.send({ embeds: [dmEmbed] });
            } catch {}
        } catch (err) {
            console.error('[/mute] Błąd:', err);
            logError(err, { type: 'slash', command: 'mute', userId: interaction.user?.id, guildId: interaction.guildId });
            return interaction.reply({ content: `❌ Nie udało się wyciszyć: ${err.message}`, ephemeral: true });
        }
    },
};
