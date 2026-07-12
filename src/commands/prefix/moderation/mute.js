/**
 * Komenda: mute
 * Wycisza użytkownika na określony czas (lub na stałe).
 * Składnia: !mute <@użytkownik|id> [czas] [powód]
 * Domyślny czas: 1 godzina
 */

const { EmbedBuilder } = require('discord.js');
const {
    checkPermissions, checkBotPermissions, checkBotHierarchy,
    parseDuration, formatDuration, createDmEmbed
} = require('../../../features/moderation/utils/permissions');
const { logError } = require('../../../utils/logger');

module.exports = {
    name: 'mute',
    aliases: ['wycisz', 'timeout'],
    description: 'Wycisza użytkownika na określony czas.',
    usage: '<@użytkownik|id> [czas np. 10m, 2h, 1d] [powód]',
    permissions: ['ModerateMembers'],

    async execute(message, args) {
        if (!args[0]) {
            return message.reply('❌ Podaj użytkownika do wyciszenia.\n`!mute <@użytkownik|id> [czas] [powód]`');
        }

        const target = message.mentions.members.first() ||
                       await message.guild.members.fetch(args[0]).catch(() => null);

        if (!target) {
            return message.reply('❌ Nie znaleziono użytkownika na serwerze.');
        }

        // Sprawdź, czy drugi argument to czas
        let duration = 60 * 60 * 1000; // domyślnie 1h
        let reasonStartIndex = 1;

        if (args[1]) {
            const parsed = parseDuration(args[1]);
            if (parsed !== null) {
                duration = parsed;
                reasonStartIndex = 2;
            }
        }

        const reason = args.slice(reasonStartIndex).join(' ') || 'Nie podano powodu';

        // Walidacja
        const permCheck = checkPermissions(message.member, target, 'mute', ['ModerateMembers']);
        if (!permCheck.allowed) return message.reply(permCheck.reason);

        const hierarchyCheck = checkBotHierarchy(message.guild, target);
        if (!hierarchyCheck.allowed) return message.reply(hierarchyCheck.reason);

        const botCheck = checkBotPermissions(message.guild, ['ModerateMembers']);
        if (!botCheck.allowed) return message.reply(botCheck.reason);

        // Limit czasu Discord timeout: max 28 dni
        const maxTimeout = 28 * 24 * 60 * 60 * 1000;
        if (duration > maxTimeout) duration = maxTimeout;

        try {
            await target.timeout(duration, `${reason} | Moderator: ${message.author.tag}`);

            const embed = new EmbedBuilder()
                .setColor(0xFFA500)
                .setTitle('🔇 Mute')
                .setDescription(`**${target.user.tag}** został wyciszony.`)
                .addFields(
                    { name: 'Czas', value: formatDuration(duration), inline: true },
                    { name: 'Moderator', value: message.author.tag, inline: true },
                    { name: 'Powód', value: reason, inline: true }
                )
                .setTimestamp();

            await message.reply({ embeds: [embed] });

            // Wyślij DM
            try {
                const dmEmbed = createDmEmbed(message.guild.name, 'mute', reason, duration);
                await target.send({ embeds: [dmEmbed] });
            } catch {}
        } catch (err) {
            console.error('[mute] Błąd:', err);
            logError(err, { type: 'prefix', command: 'mute', userId: message.author?.id, guildId: message.guild?.id });
            return message.reply(`❌ Nie udało się wyciszyć użytkownika: ${err.message}`);
        }
    },
};
