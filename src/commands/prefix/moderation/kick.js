/**
 * Komenda: kick
 * Wyrzuca użytkownika z serwera.
 * Składnia: !kick <@użytkownik|id> [powód]
 */

const { EmbedBuilder } = require('discord.js');
const { checkPermissions, checkBotPermissions, checkBotHierarchy, createDmEmbed } = require('../../../features/moderation/utils/permissions');
const { logError } = require('../../../utils/logger');

module.exports = {
    name: 'kick',
    aliases: ['wyrzuc'],
    description: 'Wyrzuca użytkownika z serwera.',
    usage: '<@użytkownik|id> [powód]',
    permissions: ['KickMembers'],

    async execute(message, args) {
        if (!args[0]) {
            return message.reply('❌ Podaj użytkownika do wyrzucenia.\n`!kick <@użytkownik|id> [powód]`');
        }

        const target = message.mentions.members.first() ||
                       await message.guild.members.fetch(args[0]).catch(() => null);

        if (!target) {
            return message.reply('❌ Nie znaleziono użytkownika na serwerze.');
        }

        const reason = args.slice(1).join(' ') || 'Nie podano powodu';

        // Walidacja uprawnień
        const permCheck = checkPermissions(message.member, target, 'kick', ['KickMembers']);
        if (!permCheck.allowed) return message.reply(permCheck.reason);

        const hierarchyCheck = checkBotHierarchy(message.guild, target);
        if (!hierarchyCheck.allowed) return message.reply(hierarchyCheck.reason);

        const botCheck = checkBotPermissions(message.guild, ['KickMembers']);
        if (!botCheck.allowed) return message.reply(botCheck.reason);

        // Wyślij DM przed kickiem
        try {
            const dmEmbed = createDmEmbed(message.guild.name, 'kick', reason);
            await target.send({ embeds: [dmEmbed] });
        } catch {}

        try {
            await target.kick(`${reason} | Moderator: ${message.author.tag}`);

            const embed = new EmbedBuilder()
                .setColor(0xFF6600)
                .setTitle('👢 Kick')
                .setDescription(`**${target.user.tag}** został wyrzucony.`)
                .addFields(
                    { name: 'Moderator', value: message.author.tag, inline: true },
                    { name: 'Powód', value: reason, inline: true }
                )
                .setTimestamp();

            await message.reply({ embeds: [embed] });
        } catch (err) {
            console.error('[kick] Błąd:', err);
            logError(err, { type: 'prefix', command: 'kick', userId: message.author?.id, guildId: message.guild?.id });
            return message.reply(`❌ Nie udało się wyrzucić użytkownika: ${err.message}`);
        }
    },
};
