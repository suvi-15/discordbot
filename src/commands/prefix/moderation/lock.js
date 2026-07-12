/**
 * Komenda: lock
 * Blokuje kanał – uniemożliwia wysyłanie wiadomości dla @everyone.
 * Składnia:
 *   !lock                    - blokuje bieżący kanał
 *   !lock <#kanał> [powód]   - blokuje podany kanał
 */

const { EmbedBuilder } = require('discord.js');
const { checkPermissions, checkBotPermissions } = require('../../../features/moderation/utils/permissions');
const { logError } = require('../../../utils/logger');

module.exports = {
    name: 'lock',
    aliases: ['zablokuj', 'zamknij'],
    description: 'Blokuje kanał – uniemożliwia wysyłanie wiadomości.',
    usage: '[#kanał] [powód]',
    permissions: ['ManageChannels'],

    async execute(message, args) {
        const channel = message.mentions.channels.first() || message.channel;
        const reason = args.filter(a => !a.startsWith('<#')).join(' ') || 'Nie podano powodu';

        // Walidacja
        const permCheck = checkPermissions(message.member, null, 'lock', ['ManageChannels']);
        if (!permCheck.allowed) return message.reply(permCheck.reason);

        const botCheck = checkBotPermissions(message.guild, ['ManageChannels']);
        if (!botCheck.allowed) return message.reply(botCheck.reason);

        try {
            // Zablokuj SendMessages dla @everyone
            await channel.permissionOverwrites.edit(
                message.guild.roles.everyone,
                { SendMessages: false },
                { reason: `${reason} | Moderator: ${message.author.tag}` }
            );

            const embed = new EmbedBuilder()
                .setColor(0xFF0000)
                .setTitle('🔒 Kanał zablokowany')
                .setDescription(`Kanał ${channel} został zablokowany.`)
                .addFields(
                    { name: 'Moderator', value: message.author.tag, inline: true },
                    { name: 'Powód', value: reason, inline: true }
                )
                .setTimestamp();

            await message.reply({ embeds: [embed] });

            // Jeśli to inny kanał, wyślij też powiadomienie tam
            if (channel.id !== message.channel.id) {
                await channel.send({ embeds: [embed] });
            }
        } catch (err) {
            console.error('[lock] Błąd:', err);
            logError(err, { type: 'prefix', command: 'lock', userId: message.author?.id, guildId: message.guild?.id });
            return message.reply(`❌ Nie udało się zablokować kanału: ${err.message}`);
        }
    },
};
