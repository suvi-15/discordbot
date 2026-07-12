/**
 * Slash komenda: /unlock
 * Odblokowuje kanał – przywraca wysyłanie wiadomości dla @everyone.
 */

const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { checkPermissions, checkBotPermissions } = require('../../../features/moderation/utils/permissions');
const { logError } = require('../../../utils/logger');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('unlock')
        .setDescription('Odblokowuje kanał – przywraca wysyłanie wiadomości.')
        .addChannelOption(option =>
            option.setName('kanał')
                .setDescription('Kanał do odblokowania (domyślnie bieżący)')
                .setRequired(false))
        .addStringOption(option =>
            option.setName('powód')
                .setDescription('Powód odblokowania')
                .setRequired(false)),

    async execute(interaction) {
        const channel = interaction.options.getChannel('kanał') || interaction.channel;
        const reason = interaction.options.getString('powód') || 'Nie podano powodu';

        const permCheck = checkPermissions(interaction.member, null, ['ManageChannels']);
        if (!permCheck.allowed) return interaction.reply({ content: permCheck.reason, ephemeral: true });

        const botCheck = checkBotPermissions(interaction.guild, ['ManageChannels']);
        if (!botCheck.allowed) return interaction.reply({ content: botCheck.reason, ephemeral: true });

        if (!channel.isTextBased?.()) {
            return interaction.reply({ content: '❌ Można odblokowywać tylko kanały tekstowe.', ephemeral: true });
        }

        try {
            await channel.permissionOverwrites.edit(
                interaction.guild.roles.everyone,
                { SendMessages: null },
                { reason: `${reason} | Moderator: ${interaction.user.tag}` }
            );

            const embed = new EmbedBuilder()
                .setColor(0x00FF00)
                .setTitle('🔓 Kanał odblokowany')
                .setDescription(`Kanał ${channel} został odblokowany.`)
                .addFields(
                    { name: 'Moderator', value: interaction.user.tag, inline: true },
                    { name: 'Powód', value: reason, inline: true }
                )
                .setTimestamp();

            await interaction.reply({ embeds: [embed] });

            if (channel.id !== interaction.channel.id) {
                await channel.send({ embeds: [embed] });
            }
        } catch (err) {
            console.error('[/unlock] Błąd:', err);
            logError(err, { type: 'slash', command: 'unlock', userId: interaction.user?.id, guildId: interaction.guildId });
            return interaction.reply({ content: `❌ Nie udało się odblokować kanału: ${err.message}`, ephemeral: true });
        }
    },
};
