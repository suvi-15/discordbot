/**
 * Komenda: ban
 * Banuje użytkownika z serwera.
 * Składnia: !ban <@użytkownik|id> [powód]
 */

const { EmbedBuilder } = require('discord.js');
const { checkPermissions, checkBotPermissions, checkBotHierarchy } = require('../../../features/moderation/utils/permissions');
const { logError } = require('../../../utils/logger');

module.exports = {
    name: 'ban',
    aliases: ['wypierdalaj'],
    description: 'Banuje użytkownika z serwera.',
    usage: '<@użytkownik|id> [powód]',
    permissions: ['BanMembers'],

    async execute(message, args) {
        if (!args[0]) {
            return message.reply('❌ Podaj użytkownika do zbanowania.\n`!ban <@użytkownik|id> [powód]`');
        }

        // Znajdź użytkownika (może być po ID, nawet jeśli nie jest na serwerze)
        let target;
        try {
            target = await message.guild.members.fetch(
                message.mentions.members.first()?.id || args[0]
            ).catch(() => null);
            
            if (!target) {
                target = await message.client.users.fetch(args[0]);
            }
        } catch {
            return message.reply('❌ Nie znaleziono użytkownika.');
        }

        const reason = args.slice(1).join(' ') || 'Nie podano powodu';

        // Walidacja uprawnień (tylko dla członków na serwerze)
        if (target.roles) {
            const permCheck = checkPermissions(message.member, target, 'ban', ['BanMembers']);
            if (!permCheck.allowed) return message.reply(permCheck.reason);

            const hierarchyCheck = checkBotHierarchy(message.guild, target);
            if (!hierarchyCheck.allowed) return message.reply(hierarchyCheck.reason);
        }

        const botCheck = checkBotPermissions(message.guild, ['BanMembers']);
        if (!botCheck.allowed) return message.reply(botCheck.reason);

        const targetUser = target.user || target;
        const targetTag = targetUser.tag || target.tag || target.id;

        try {
            await message.guild.bans.create(target.id || target, {
                reason: `${reason} | Moderator: ${message.author.tag}`,
                deleteMessageSeconds: 604800, // 7 dni
            });

            const embed = new EmbedBuilder()
                .setColor(0xFF0000)
                .setTitle('🔨 Ban')
                .setDescription(`**${targetTag}** został zbanowany.`)
                .addFields(
                    { name: 'Moderator', value: message.author.tag, inline: true },
                    { name: 'Powód', value: reason, inline: true }
                )
                .setTimestamp();

            await message.reply({ embeds: [embed] });

            // Wyślij DM do ukaranego
            try {
                const dmEmbed = new EmbedBuilder()
                    .setColor(0xFF0000)
                    .setTitle('🔨 Zostałeś zbanowany')
                    .setDescription(`Zostałeś zbanowany na serwerze **${message.guild.name}**`)
                    .addFields(
                        { name: 'Moderator', value: message.author.tag, inline: true },
                        { name: 'Powód', value: reason, inline: true }
                    )
                    .setTimestamp();
                await targetUser.send({ embeds: [dmEmbed] });
            } catch {
                // Nie udało się wysłać DM
            }
        } catch (err) {
            console.error('[ban] Błąd:', err);
            logError(err, { type: 'prefix', command: 'ban', userId: message.author?.id, guildId: message.guild?.id });
            return message.reply(`❌ Nie udało się zbanować użytkownika: ${err.message}`);
        }
    },
};
