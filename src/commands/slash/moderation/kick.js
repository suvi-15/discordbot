/**
 * Slash komenda: /kick
 * Wyrzuca użytkownika z serwera.
 */

const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { checkPermissions, checkBotPermissions, checkBotHierarchy, createDmEmbed } = require('../../../features/moderation/utils/permissions');
const { logError } = require('../../../utils/logger');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('kick')
        .setDescription('Wyrzuca użytkownika z serwera.')
        .addUserOption(option =>
            option.setName('użytkownik')
                .setDescription('Użytkownik do wyrzucenia')
                .setRequired(true))
        .addStringOption(option =>
            option.setName('powód')
                .setDescription('Powód wyrzucenia')
                .setRequired(false)),

    async execute(interaction) {
        const target = interaction.options.getMember('użytkownik');

        if (!target) {
            return interaction.reply({ content: '❌ Użytkownik nie znajduje się na serwerze.', ephemeral: true });
        }

        const reason = interaction.options.getString('powód') || 'Nie podano powodu';

        // Walidacja
        const permCheck = checkPermissions(interaction.member, target, ['KickMembers']);
        if (!permCheck.allowed) return interaction.reply({ content: permCheck.reason, ephemeral: true });

        const hierarchyCheck = checkBotHierarchy(interaction.guild, target);
        if (!hierarchyCheck.allowed) return interaction.reply({ content: hierarchyCheck.reason, ephemeral: true });

        const botCheck = checkBotPermissions(interaction.guild, ['KickMembers']);
        if (!botCheck.allowed) return interaction.reply({ content: botCheck.reason, ephemeral: true });

        // DM
        try {
            const dmEmbed = createDmEmbed(interaction.guild.name, 'kick', reason);
            await target.send({ embeds: [dmEmbed] });
        } catch {}

        try {
            await target.kick(`${reason} | Moderator: ${interaction.user.tag}`);

            const embed = new EmbedBuilder()
                .setColor(0xFF6600)
                .setTitle('👢 Kick')
                .setDescription(`**${target.user.tag}** został wyrzucony.`)
                .addFields(
                    { name: 'Moderator', value: interaction.user.tag, inline: true },
                    { name: 'Powód', value: reason, inline: true }
                )
                .setTimestamp();

            await interaction.reply({ embeds: [embed] });
        } catch (err) {
            console.error('[/kick] Błąd:', err);
            logError(err, { type: 'slash', command: 'kick', userId: interaction.user?.id, guildId: interaction.guildId });
            return interaction.reply({ content: `❌ Nie udało się wyrzucić: ${err.message}`, ephemeral: true });
        }
    },
};
