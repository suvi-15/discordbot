/**
 * Komenda: unlock
 * Odblokowuje kanał – przywraca możliwość wysyłania wiadomości dla @everyone.
 * Składnia:
 *   !unlock                    - odblokowuje bieżący kanał
 *   !unlock <#kanał> [powód]   - odblokowuje podany kanał
 */

const { EmbedBuilder } = require('discord.js');
const { checkPermissions, checkBotPermissions } = require('../../../features/moderation/utils/permissions');
const { logError } = require('../../../utils/logger');

module.exports = {
    name: 'unlock',
    aliases: ['odblokuj', 'otwórz', 'otworz'],
    description: 'Odblokowuje kanał – przywraca wysyłanie wiadomości.',
    usage: '[#kanał] [powód]',
    permissions: ['ManageChannels'],

    async execute(message, args) {
        const channel = message.mentions.channels.first() || message.channel;
        const reason = args.filter(a => !a.startsWith('<#')).join(' ') || 'Nie podano powodu';

        // Walidacja
        const permCheck = checkPermissions(message.member, null, 'unlock', ['ManageChannels']);
        if (!permCheck.allowed) return message.reply(permCheck.reason);

        const botCheck = checkBotPermissions(message.guild, ['ManageChannels']);
        if (!botCheck.allowed) return message.reply(botCheck.reason);

        try {
            // Przywróć SendMessages dla @everyone (ustaw na null = inherit)
            await channel.permissionOverwrites.edit(
                message.guild.roles.everyone,
                { SendMessages: null },
                { reason: `${reason} | Moderator: ${message.author.tag}` }
            );

            const embed = new EmbedBuilder()
                .setColor(0x00FF00)
                .setTitle('🔓 Kanał odblokowany')
                .setDescription(`Kanał ${channel} został odblokowany.`)
                .addFields(
                    { name: 'Moderator', value: message.author.tag, inline: true },
                    { name: 'Powód', value: reason, inline: true }
                )
                .setTimestamp();

            await message.reply({ embeds: [embed] });

            // Powiadomienie w odblokowanym kanale jeśli inny
            if (channel.id !== message.channel.id) {
                await channel.send({ embeds: [embed] });
            }
        } catch (err) {
            console.error('[unlock] Błąd:', err);
            logError(err, { type: 'prefix', command: 'unlock', userId: message.author?.id, guildId: message.guild?.id });
            return message.reply(`❌ Nie udało się odblokować kanału: ${err.message}`);
        }
    },
};
