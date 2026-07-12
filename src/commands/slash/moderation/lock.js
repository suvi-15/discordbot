/**
 * Slash komenda: /lock
 * Blokuje kanał przed wysyłaniem wiadomości przez @everyone.
 */

const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { checkPermissions, checkBotPermissions } = require('../../../features/moderation/utils/permissions');
const { logError } = require('../../../utils/logger');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('lock')
        .setDescription('Blokuje kanał – uniemożliwia wysyłanie wiadomości.')
        .addChannelOption(option =>
            option.setName('kanał')
                .setDescription('Kanał do zablokowania (domyślnie bieżący)')
                .setRequired(false))
        .addStringOption(option =>
            option.setName('powód')
                .setDescription('Powód blokady')
                .setRequired(false)),

    async execute(interaction) {
        const channel = interaction.options.getChannel('kanał') || interaction.channel;
        const reason = interaction.options.getString('powód') || 'Nie podano powodu';

        // Walidacja
        const permCheck = checkPermissions(interaction.member, null, ['ManageChannels']);
        if (!permCheck.allowed) return interaction.reply({ content: permCheck.reason, ephemeral: true });

        const botCheck = checkBotPermissions(interaction.guild, ['ManageChannels']);
        if (!botCheck.allowed) return interaction.reply({ content: botCheck.reason, ephemeral: true });

        // Sprawdź czy kanał to kanał tekstowy
        if (!channel.isTextBased?.()) {
            return interaction.reply({ content: '❌ Można blokować tylko kanały tekstowe.', ephemeral: true });
        }

        try {
            await channel.permissionOverwrites.edit(
                interaction.guild.roles.everyone,
                { SendMessages: false },
                { reason: `${reason} | Moderator: ${interaction.user.tag}` }
            );

            const embed = new EmbedBuilder()
                .setColor(0xFF0000)
                .setTitle('🔒 Kanał zablokowany')
                .setDescription(`Kanał ${channel} został zablokowany.`)
                .addFields(
                    { name: 'Moderator', value: interaction.user.tag, inline: true },
                    { name: 'Powód', value: reason, inline: true }
                )
                .setTimestamp();

            await interaction.reply({ embeds: [embed] });

            // Wyślij powiadomienie w zablokowanym kanale jeśli inny
            if (channel.id !== interaction.channel.id) {
                await channel.send({ embeds: [embed] });
            }
        } catch (err) {
            console.error('[/lock] Błąd:', err);
            logError(err, { type: 'slash', command: 'lock', userId: interaction.user?.id, guildId: interaction.guildId });
            return interaction.reply({ content: `❌ Nie udało się zablokować kanału: ${err.message}`, ephemeral: true });
        }
    },
};
